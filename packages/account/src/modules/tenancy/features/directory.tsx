'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  UserRound,
  FlaskConical,
  Plus,
  ArrowRight,
  Users,
  LogIn,
} from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Dialog,
  DialogTrigger,
  DialogContent,
  Field,
  Select,
  TextField,
  buttonClass,
  EmptyState,
} from '@neumae/ui';
import { productName } from '@neumae/brand';
import type { Product } from '@neumae/contracts';
import { usePreview } from './preview-context';
import { productHome } from '../domain/experience';
import { accessibleWorkspaces, makeScope, roleLabels } from '../domain/workspace';
type NewProduct = 'cloud' | 'enterprise' | 'labs';
export function WorkspaceDirectory({ product }: { product?: Product }) {
  const { state, dispatch, surface } = usePreview();
  const router = useRouter();
  const [open, setOpen] = useState(false),
    [name, setName] = useState(''),
    [newProduct, setNewProduct] = useState<NewProduct>(
      surface === 'foundation' ? 'labs' : product === 'enterprise' ? 'enterprise' : 'cloud',
    ),
    [error, setError] = useState('');
  const rows = accessibleWorkspaces(state).filter(
    (r) => !product || r.workspace.product === product,
  );
  function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const result = dispatch({
      type: 'create-organization',
      name,
      product: newProduct,
      id: crypto.randomUUID(),
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setOpen(false);
    if (result.state.active) router.push('/workspaces/' + result.state.active.workspaceId);
  }
  if (!state.identityId)
    return (
      <EmptyState
        title="Log in to continue"
        description="Log in to access your workspaces."
        icon={<LogIn size={24} />}
        action={
          <Link className={buttonClass()} href="/sign-in">
            Log in
          </Link>
        }
      />
    );
  return (
    <div className="page-stack">
      <div className="page-heading">
        <div>
          <h1>{product ? productName(product) : 'Workspaces'}</h1>
          <p className="lead">
            {product
              ? 'Select a workspace available for this product.'
              : 'Manage your personal and organization workspaces in one place.'}
          </p>
        </div>
        <Dialog
          open={open}
          onOpenChange={(v) => {
            setOpen(v);
            setError('');
            if (v) {
              setName('');
              setNewProduct(
                surface === 'foundation'
                  ? 'labs'
                  : product === 'enterprise'
                    ? 'enterprise'
                    : 'cloud',
              );
            }
          }}
        >
          {product !== 'personal' && (
            <DialogTrigger asChild>
              <Button>
                <Plus size={16} /> New organization
              </Button>
            </DialogTrigger>
          )}
          <DialogContent
            title="Create organization"
            description="Creates an independent fictional tenant in memory."
          >
            <form className="auth-form" onSubmit={create} noValidate>
              <TextField
                id="org-name"
                label="Organization name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={64}
                error={error || undefined}
                required
                placeholder="Example organization"
              />
              <Field id="org-product" label="Initial product">
                <Select
                  id="org-product"
                  value={newProduct}
                  onChange={(e) => setNewProduct(e.target.value as NewProduct)}
                >
                  {surface === 'foundation' ? (
                    <option value="labs">Labs</option>
                  ) : (
                    <>
                      <option value="cloud">Cloud</option>
                      <option value="enterprise">Enterprise</option>
                    </>
                  )}
                </Select>
              </Field>
              <Button type="submit">Create organization</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
      <Card className="directory-intro">
        <div>
          <h2>Explore another experience</h2>
          <p className="lead">
            Add a new product or join an existing organization without changing your identity.
          </p>
        </div>
        <div className="directory-actions">
          {surface === 'foundation' && (
            <Link className={buttonClass('secondary')} href="/accept-invitation">
              <Users size={16} /> Join workspace
            </Link>
          )}
          <Link className={buttonClass()} href="/onboarding">
            Add experience <ArrowRight size={16} />
          </Link>
        </div>
      </Card>
      <section className="directory-section">
        <div className="section-heading">
          <h2>Available workspaces</h2>
          <span className="result-count">
            {rows.length} workspace{rows.length !== 1 ? 's' : ''}
          </span>
        </div>
        {rows.length === 0 ? (
          <EmptyState
            title="No workspaces for this product"
            description="Add an experience to create a workspace in this preview."
            action={
              <Link className={buttonClass()} href="/onboarding">
                Explore experiences
              </Link>
            }
          />
        ) : (
          <div className="directory-grid">
            {rows.map(({ workspace, tenant, membership }) => {
              const Icon =
                tenant.kind === 'personal'
                  ? UserRound
                  : tenant.kind === 'community'
                    ? FlaskConical
                    : Building2;
              return (
                <Card className="directory-card" key={workspace.id}>
                  <div className="directory-card-top">
                    <span className="intro-icon">
                      <Icon size={23} />
                    </span>
                    {state.active?.workspaceId === workspace.id && (
                      <Badge tone="success">Selected</Badge>
                    )}
                  </div>
                  <div>
                    <h3>{workspace.name}</h3>
                    <p>
                      {tenant.kind.charAt(0).toUpperCase() + tenant.kind.slice(1)} ·{' '}
                      {productName(workspace.product)}
                    </p>
                  </div>
                  <div className="directory-card-bottom">
                    <Badge>{roleLabels[membership.role]}</Badge>
                    <Button
                      variant="secondary"
                      size="sm"
                      aria-label={'Open ' + workspace.name}
                      onClick={() => {
                        const result = dispatch({
                          type: 'switch',
                          scope: makeScope(state.identityId!, tenant.id, workspace.id),
                        });
                        if (result.ok) router.push(productHome(workspace.product));
                        else setError(result.error);
                      }}
                    >
                      Open <ArrowUpRight size={14} />
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
        {error && !open && <Alert title={error} tone="danger" announce />}
      </section>
      <Alert title="Development preview">
        All workspaces and memberships are fictional. Local changes reset after a refresh or
        identity change.
      </Alert>
    </div>
  );
}
