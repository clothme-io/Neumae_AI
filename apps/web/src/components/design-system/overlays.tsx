'use client';
import { useState } from 'react';
import { Plus, Search } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  Card,
  DataTable,
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
  Input,
  TextField,
} from '@neumae/ui';
type ExampleResource = {
  id: string;
  name: string;
  kind: string;
  status: 'Ready' | 'Draft' | 'Pending';
};
const initial: ExampleResource[] = [
  { id: '1', name: 'Research dataset', kind: 'Dataset', status: 'Ready' },
  { id: '2', name: 'Evaluation notebook', kind: 'Notebook', status: 'Draft' },
  { id: '3', name: 'Demo service', kind: 'Service', status: 'Pending' },
];
export function Overlays() {
  const [rows, setRows] = useState(initial);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const filtered = rows.filter((row) =>
    [row.name, row.kind, row.status].some((value) =>
      value.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
  function changeOpen(next: boolean) {
    setOpen(next);
    if (next) {
      setDraft('');
      setError('');
    }
  }
  function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim()) {
      setError('Enter a resource name.');
      document.getElementById('demo-resource-name')?.focus();
      return;
    }
    setRows((previous) => [
      ...previous,
      { id: crypto.randomUUID(), name: draft.trim(), kind: 'Example', status: 'Draft' },
    ]);
    setQuery('');
    setNotice('Example resource added locally.');
    setOpen(false);
  }
  return (
    <div className="workshop-stack">
      <Card className="workshop-section">
        <div className="workshop-section-heading">
          <div>
            <h2>Data table and dialog</h2>
            <p>Try searching the table or add an in-memory example resource.</p>
          </div>
          <Dialog open={open} onOpenChange={changeOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus size={16} />
                New example
              </Button>
            </DialogTrigger>
            <DialogContent
              title="Add example resource"
              description="This changes the table on this screen only. No deployment, data upload or server request occurs."
            >
              <form className="workshop-form" onSubmit={create} noValidate>
                <TextField
                  id="demo-resource-name"
                  label="Resource name"
                  required
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    if (error) setError('');
                  }}
                  error={error || undefined}
                  maxLength={72}
                  placeholder="Example name"
                />
                <div className="workshop-dialog-actions">
                  <DialogClose asChild>
                    <Button variant="secondary">Cancel</Button>
                  </DialogClose>
                  <Button type="submit">Add resource</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
        <label className="search-field">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Search examples</span>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search example resources…"
          />
        </label>
        <DataTable
          caption="Synthetic resource records"
          rows={filtered}
          getRowKey={(row) => row.id}
          columns={[
            { id: 'name', header: 'Resource', cell: (row) => <strong>{row.name}</strong> },
            { id: 'kind', header: 'Type', cell: (row) => row.kind },
            {
              id: 'status',
              header: 'Status',
              cell: (row) => (
                <Badge
                  tone={
                    row.status === 'Ready'
                      ? 'success'
                      : row.status === 'Pending'
                        ? 'warning'
                        : 'neutral'
                  }
                >
                  {row.status}
                </Badge>
              ),
            },
          ]}
          empty="No matching example resources"
        />
        <div className="workshop-table-footer">
          <span>
            {filtered.length} of {rows.length} examples
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setRows(initial);
              setQuery('');
              setNotice('Examples reset.');
            }}
          >
            Reset examples
          </Button>
        </div>
        {notice && <Alert tone="success" title={notice} announce />}
      </Card>
      <Card className="workshop-section">
        <h2>Keyboard behavior</h2>
        <p className="workshop-note">
          The Radix-based dialog keeps focus within the modal and returns it to the trigger on
          close. Tabs support keyboard navigation. Use Tab, Shift+Tab, arrow keys and Escape to
          review.
        </p>
      </Card>
    </div>
  );
}
