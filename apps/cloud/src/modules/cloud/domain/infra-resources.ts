// Configuration preferences, not provider capabilities or operational instructions.
export const additionalInfraKinds = [
  'storage',
  'volume',
  'cache',
  'messaging',
  'network',
  'dns',
  'load-balancer',
  'backups',
] as const;
export type AdditionalInfraKind = (typeof additionalInfraKinds)[number];
type FieldDefinition = { id: string; label: string; options: readonly string[]; advanced?: true };
const field = (
  id: string,
  label: string,
  options: readonly string[],
  advanced = false,
): FieldDefinition => ({ id, label, options, ...(advanced ? { advanced: true as const } : {}) });
export const resourceFields: Record<AdditionalInfraKind, readonly FieldDefinition[]> = {
  storage: [
    field('purpose', 'What will you store?', [
      'Application files',
      'AI datasets or checkpoints',
      'Backups and archives',
    ]),
    field('access', 'Access preference', ['Private access', 'Review sharing requirements later']),
    field('capacity', 'Storage preference', ['20 GB', '50 GB', '100 GB', '500 GB', '1 TB'], true),
    field(
      'versioning',
      'File versioning preference',
      ['Recommended', 'Requested', 'Not requested'],
      true,
    ),
  ],
  volume: [
    field('purpose', 'What will you use it for?', [
      'Application data',
      'Database data',
      'Model files and checkpoints',
    ]),
    field('attachment', 'Attachment preference', [
      'Attach to one compatible service later',
      'Review shared storage requirements later',
    ]),
    field(
      'capacity',
      'Volume capacity preference',
      ['20 GB', '50 GB', '100 GB', '500 GB', '1 TB'],
      true,
    ),
    field(
      'performance',
      'Performance preference',
      ['Balanced', 'High I/O', 'Cost efficient'],
      true,
    ),
  ],
  cache: [
    field('purpose', 'What will you use it for?', [
      'Speed up an application',
      'Session data',
      'Frequently accessed data',
    ]),
    field('durability', 'Durability preference', ['Temporary cache', 'Request persistence']),
    field(
      'engine',
      'Cache engine preference',
      ['Recommend a compatible cache', 'Redis-compatible', 'Valkey-compatible'],
      true,
    ),
    field('memory', 'Memory preference', ['1 GB', '2 GB', '4 GB', '8 GB', '16 GB'], true),
  ],
  messaging: [
    field('purpose', 'What will you use it for?', [
      'Background jobs',
      'Service events',
      'Task queues',
    ]),
    field('delivery', 'Delivery preference', [
      'Recommend delivery semantics',
      'At-least-once delivery',
    ]),
    field(
      'engine',
      'Messaging engine preference',
      ['Recommend a compatible service', 'RabbitMQ-compatible', 'Kafka-compatible'],
      true,
    ),
    field('retention', 'Message retention preference', ['1 day', '7 days', '30 days'], true),
  ],
  network: [
    field('purpose', 'What will you connect?', [
      'Services in this environment',
      'Private application and database',
      'Private compute workloads',
    ]),
    field('access', 'Network access preference', [
      'Private only',
      'Review controlled external access later',
    ]),
    field(
      'addressing',
      'Addressing preference',
      ['Recommend an address range', 'Review custom address range later'],
      true,
    ),
    field(
      'isolation',
      'Network isolation preference',
      ['Environment isolation', 'Review segmentation later'],
      true,
    ),
  ],
  dns: [
    field('purpose', 'What do you want to connect?', [
      'A website',
      'An application or API',
      'A private service',
    ]),
    field('ownership', 'Domain preference', [
      'Connect a domain I own later',
      'Choose a domain later',
    ]),
    field(
      'records',
      'DNS record preference',
      ['Recommend records', 'A or AAAA records', 'CNAME records'],
      true,
    ),
    field('ttl', 'DNS TTL preference', ['Automatic', '300 seconds', '3600 seconds'], true),
  ],
  'load-balancer': [
    field('purpose', 'What traffic will you distribute?', [
      'Web application traffic',
      'API traffic',
      'Internal service traffic',
    ]),
    field('access', 'Access preference', ['Private access', 'Public access with TLS requested']),
    field(
      'algorithm',
      'Routing preference',
      ['Recommend routing', 'Round robin', 'Least connections'],
      true,
    ),
    field(
      'health',
      'Health check preference',
      ['Recommend health checks', 'HTTP health checks', 'TCP health checks'],
      true,
    ),
  ],
  backups: [
    field('purpose', 'What will you protect?', [
      'Database data',
      'Application data',
      'Storage or volume data',
    ]),
    field('schedule', 'Backup frequency preference', ['Daily', 'Weekly']),
    field('retention', 'Retention preference', ['7 days', '14 days', '30 days', '90 days'], true),
    field(
      'restore',
      'Recovery preference',
      ['Review restore requirements later', 'Request recovery testing'],
      true,
    ),
  ],
};
export function isAdditionalKind(kind: string): kind is AdditionalInfraKind {
  return additionalInfraKinds.some((item) => item === kind);
}
export function defaultResourceSettings(kind: AdditionalInfraKind): Record<string, string> {
  return Object.fromEntries(resourceFields[kind].map((item) => [item.id, item.options[0]]));
}
export function validResourceSettings(
  kind: AdditionalInfraKind,
  settings: Readonly<Record<string, string>>,
  simple: boolean,
) {
  const fields = resourceFields[kind];
  return (
    Object.keys(settings).length === fields.length &&
    fields.every(
      (item) =>
        item.options.includes(settings[item.id]) &&
        (!simple || !item.advanced || settings[item.id] === item.options[0]),
    )
  );
}
export function resetAdvancedResourceSettings(
  kind: AdditionalInfraKind,
  settings: Readonly<Record<string, string>>,
) {
  return Object.fromEntries(
    resourceFields[kind].map((item) => [
      item.id,
      item.advanced ? item.options[0] : settings[item.id],
    ]),
  );
}
