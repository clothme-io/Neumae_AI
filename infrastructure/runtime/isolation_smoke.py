"""Trusted development/CI fixtures only; never invoke this module from a user request.

No caller-supplied code, mounts, environment, image, network, device or resource flags.
This is a smoke test of container controls, not a production hostile-code sandbox.
"""
import argparse
import subprocess
import unittest
from uuid import UUID, uuid4

IMAGE = "neumae-python-base:ci"
MEMORY = "256m"
FIXTURES = {
    "isolation": """
import os, pathlib, time
path=pathlib.Path('/workspace/marker')
assert not path.exists()
path.write_text(os.environ['EXECUTION_ID'])
assert not pathlib.Path('/var/run/docker.sock').exists()
assert os.getuid()==10001
try:
    pathlib.Path('/etc/neumae-test-write').write_text('bad')
except OSError:
    pass
else:
    raise AssertionError('Root filesystem writable')
assert set(os.listdir('/sys/class/net')) == {'lo'}
time.sleep(3)
assert path.read_text()==os.environ['EXECUTION_ID']
print('isolated', flush=True)
""",
    "failure": "import time; time.sleep(1); raise SystemExit(17)",
    "oom": "import time; time.sleep(1); x=bytearray(450*1024*1024); x[::4096]=b'x'*(len(x)//4096); raise AssertionError('memory limit not enforced')",
}

def command(surface: str, tenant: UUID, workspace: UUID, execution: UUID, fixture: str) -> list[str]:
    if surface not in ("foundation", "cloud"):
        raise ValueError("invalid surface")
    if not all(isinstance(value, UUID) and value.version == 4 for value in (tenant, workspace, execution)):
        raise ValueError("server-generated UUIDs required")
    if fixture not in FIXTURES:
        raise ValueError("trusted fixture required")
    return [
        "docker", "run", "--rm", "--name", f"neumae-ci-{execution.hex}",
        "--label", f"neumae.surface={surface}", "--label", f"neumae.tenant={tenant}",
        "--label", f"neumae.workspace={workspace}", "--label", f"neumae.execution={execution}",
        "--user", "10001:10001", "--read-only", "--network", "none", "--ipc", "private",
        "--cap-drop", "ALL", "--security-opt", "no-new-privileges=true",
        "--memory", MEMORY, "--memory-swap", MEMORY, "--cpus", "0.5", "--pids-limit", "64",
        "--ulimit", "nofile=1024:1024", "--init", "--log-driver", "local", "--log-opt", "max-size=1m",
        "--log-opt", "max-file=1", "--log-opt", "compress=false", "--tmpfs", "/tmp:rw,noexec,nosuid,nodev,size=32m,mode=1777",
        "--tmpfs", "/workspace:rw,noexec,nosuid,nodev,size=64m,uid=10001,gid=10001,mode=0700",
        "--env", f"EXECUTION_ID={execution}", IMAGE, "python", "-c", FIXTURES[fixture],
    ]

class PolicyTests(unittest.TestCase):
    def test_reject_untrusted_inputs(self):
        with self.assertRaises(ValueError):
            command("cloud", uuid4(), uuid4(), uuid4(), "arbitrary code")
        with self.assertRaises(ValueError):
            command("unknown", uuid4(), uuid4(), uuid4(), "isolation")
        with self.assertRaises(ValueError):
            command("cloud", "fake", uuid4(), uuid4(), "isolation")

    def test_fixed_bounds_and_unique_execution(self):
        tenant, workspace = uuid4(), uuid4()
        a = command("foundation", tenant, workspace, uuid4(), "isolation")
        b = command("foundation", tenant, workspace, uuid4(), "isolation")
        self.assertNotEqual(a[a.index("--name")+1], b[b.index("--name")+1])
        for flag, value in (("--network","none"),("--user","10001:10001"),("--ipc","private"),
                            ("--memory",MEMORY),("--memory-swap",MEMORY),("--cpus","0.5"),
                            ("--cap-drop","ALL"),("--pids-limit","64")):
            self.assertEqual(a[a.index(flag)+1], value)
        for flag in ("--privileged","--volume","--mount","--gpus","--device","--pid"):
            self.assertNotIn(flag, a)
        self.assertIn("--read-only", a)

def run_pair(failure: str, same_workspace: bool):
    tenant, workspace = uuid4(), uuid4()
    executions = [uuid4(), uuid4(), uuid4()]
    plans = [
        command("foundation", tenant, workspace, executions[0], "isolation"),
        command("foundation" if same_workspace else "cloud",
                tenant if same_workspace else uuid4(), workspace if same_workspace else uuid4(),
                executions[1], "isolation"),
        command("cloud", uuid4(), uuid4(), executions[2], failure),
    ]
    processes = []
    try:
        for plan in plans:
            processes.append(subprocess.Popen(plan, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True))
        results = [p.communicate(timeout=60) for p in processes]
        assert [p.returncode for p in processes[:2]] == [0, 0], results
        assert all("isolated" in output for output, _ in results[:2]), results
        assert processes[2].returncode == (137 if failure == "oom" else 17), results
    finally:
        for p, execution in zip(processes, executions):
            if p.poll() is None:
                subprocess.run(["docker","rm","-f",f"neumae-ci-{execution.hex}"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=15,check=False)
                p.kill()
                p.communicate()

if __name__ == "__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--docker", action="store_true")
    args=parser.parse_args()
    result=unittest.TextTestRunner().run(unittest.defaultTestLoader.loadTestsFromTestCase(PolicyTests))
    if not result.wasSuccessful():
        raise SystemExit(1)
    if args.docker:
        run_pair("failure", True)
        run_pair("oom", False)
        print("Concurrent disposable fixture isolation passed")
