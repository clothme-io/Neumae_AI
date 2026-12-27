'use client';
import { useState } from 'react';
import { Button, Card, Field, Input, Select, TextField } from '@neumae/ui';
export function TrainingConfig({ advanced }: { advanced: boolean }) {
  const [source, setSource] = useState('External checkpoint');
  const [method, setMethod] = useState('Pre-training');
  const [modality, setModality] = useState('Language');
  const [framework, setFramework] = useState('PyTorch');
  const [lr, setLr] = useState('0.0001');
  const [batch, setBatch] = useState('16');
  const [seed, setSeed] = useState('42');
  const [precision, setPrecision] = useState('bf16');
  const [dataset, setDataset] = useState('Example knowledge dataset');
  const [parallelism, setParallelism] = useState('Single device');
  const options = (
    id: string,
    label: string,
    value: string,
    onChange: (v: string) => void,
    choices: string[],
  ) => (
    <Field id={id} label={label}>
      <Select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {choices.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </Select>
    </Field>
  );
  return (
    <div className="ai-training-grid">
      <Card className="ai-fields">
        <h3>{advanced ? 'Advanced configuration' : 'Guided configuration'}</h3>
        {options('train-source', 'Model source', source, setSource, [
          'External checkpoint',
          'Example project checkpoint',
          'Train from scratch',
        ])}
        <div className="ai-two-fields">
          {options('train-method', 'Method', method, setMethod, [
            'Pre-training',
            'Continued pre-training',
            'Fine-tuning',
            'Preference optimization',
            'Distillation',
            'Custom research',
          ])}
          {options('train-modality', 'Modality', modality, setModality, [
            'Language',
            'Vision',
            'Audio',
            'Multimodal',
            'Other',
          ])}
        </div>
        {options('train-dataset', 'Training data', dataset, setDataset, [
          'Example knowledge dataset',
          'Example multimodal dataset',
          'Custom dataset composition',
        ])}
        {options('train-framework', 'Runtime framework', framework, setFramework, [
          'PyTorch',
          'TensorFlow / Keras',
          'JAX',
          'Custom',
        ])}
        {advanced && (
          <>
            <div className="ai-two-fields">
              <TextField
                id="train-lr"
                label="Learning rate"
                type="number"
                min="0"
                step="any"
                value={lr}
                onChange={(e) => setLr(e.target.value)}
              />
              <TextField
                id="train-batch"
                label="Batch size"
                type="number"
                min="1"
                value={batch}
                onChange={(e) => setBatch(e.target.value)}
              />
            </div>
            <div className="ai-two-fields">
              <Field id="train-seed" label="Random seed">
                <Input
                  id="train-seed"
                  type="number"
                  value={seed}
                  onChange={(e) => setSeed(e.target.value)}
                />
              </Field>
              {options('train-precision', 'Precision', precision, setPrecision, [
                'bf16',
                'fp16',
                'fp32',
                'Custom',
              ])}
            </div>
            {options('train-parallel', 'Parallelism', parallelism, setParallelism, [
              'Single device',
              'Data parallel',
              'Tensor parallel',
              'Pipeline parallel',
              'Hybrid',
            ])}
          </>
        )}
        <p className="ai-small">
          Local configuration only; values are not persisted, validated against live capacity or
          sent to a service.
        </p>
      </Card>
      <Card className="ai-fields">
        <h3>Configuration summary</h3>
        <dl className="ai-detail-list">
          {[
            ['Model source', source],
            ['Method', method],
            ['Modality', modality],
            ['Data', dataset],
            ['Framework', framework],
            ...(advanced
              ? [
                  ['Learning rate', lr],
                  ['Batch size', batch],
                  ['Seed', seed],
                  ['Precision', precision],
                  ['Parallelism', parallelism],
                ]
              : []),
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <Button disabled aria-describedby="training-disabled">
          Start training
        </Button>
        <p id="training-disabled" className="ai-small">
          Requires an authorized workspace, validated model and dataset, compute allocation,
          scheduler and isolated runtime service.
        </p>
      </Card>
    </div>
  );
}
