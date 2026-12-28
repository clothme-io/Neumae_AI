'use client';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Badge, Input, Select } from '@neumae/ui';
import { ArrowUpRight, Search } from 'lucide-react';
import type { PreviewRecord } from '../domain/catalog';
export function RecordList({
  records,
  baseHref,
  title,
}: {
  records: readonly PreviewRecord[];
  baseHref: string;
  title: string;
}) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const statuses = [...new Set(records.map((r) => r.status))];
  const filtered = useMemo(
    () =>
      records.filter(
        (r) =>
          (status === 'all' || r.status === status) &&
          [r.title, r.kind, r.status, r.detail].some((v) =>
            v.toLowerCase().includes(search.toLowerCase().trim()),
          ),
      ),
    [records, search, status],
  );
  return (
    <section className="ai-record-panel" aria-label={title}>
      <div className="ai-record-toolbar">
        <div className="ai-filter-search">
          <Search size={16} aria-hidden />
          <Input
            aria-label="Search example records"
            placeholder="Search examples"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          className="ai-record-filter"
          aria-label="Filter by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">All statuses</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </div>
      <div className="ai-table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Type</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id}>
                <th scope="row">
                  <Link href={`${baseHref}/${r.id}`}>{r.title}</Link>
                  <span className="ai-small">{r.id}</span>
                </th>
                <td>{r.kind}</td>
                <td>
                  <Badge>{r.status}</Badge>
                </td>
                <td>
                  <Link aria-label={`View ${r.title}`} href={`${baseHref}/${r.id}`}>
                    <ArrowUpRight size={16} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtered.length === 0 && (
        <p className="ai-empty-records" role="status">
          No matching example records.
        </p>
      )}
      <div className="ai-record-foot">
        {filtered.length} of {records.length} illustrative records
      </div>
    </section>
  );
}
