'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ArrowUp, MessageCircle, Plus, Users } from 'lucide-react';
import { Button, Field, EmptyState, buttonClass } from '@neumae/ui';
import { brand, productName } from '@neumae/brand';
import {
  activeExperience,
  resolveScope,
  usePreview,
  WorkspaceDirectory,
} from '@neumae/account/tenancy';

type Message = { input: string; response: string };
const suggestions = ['Help me plan my week', 'Explain a new concept', 'Help me brainstorm ideas'];
function response(input: string) {
  if (input === suggestions[0])
    return 'Preview example: start by listing three priorities, reserve time for focused work, and leave space for unexpected tasks.';
  if (input === suggestions[1])
    return 'Preview example: choose a topic, break it into smaller ideas, then practice explaining it in your own words.';
  if (input === suggestions[2])
    return 'Preview example: describe your goal, list several different approaches, then choose one to explore.';
  return 'This is a scripted demonstration. Live AI responses will be available when the model service is connected.';
}
function Chat({ name, family }: { name: string; family: boolean }) {
  const [profile, setProfile] = useState('Personal');
  const [messages, setMessages] = useState<Record<string, Message[]>>({});
  const [input, setInput] = useState('');
  const history = messages[profile] ?? [];
  function send(text: string) {
    if (!text.trim() || text.length > 1000) return;
    setMessages((old) => ({
      ...old,
      [profile]: [...(old[profile] ?? []), { input: text.trim(), response: response(text.trim()) }],
    }));
    setInput('');
  }
  return (
    <div className="personal-chat">
      <div className="personal-chat-top">
        <span className="muted-copy">{productName('personal')}</span>
        <Button
          variant="secondary"
          onClick={() => {
            setMessages((old) => ({ ...old, [profile]: [] }));
            setInput('');
          }}
        >
          <Plus size={16} /> New chat
        </Button>
      </div>
      {family && (
        <div className="family-profile-bar" id="family">
          <Users size={18} />
          <Field id="family-profile" label="Family profile">
            <select
              id="family-profile"
              className="ui-input"
              value={profile}
              onChange={(e) => {
                setProfile(e.target.value);
                setInput('');
              }}
            >
              <option>Personal</option>
              <option>Household profile</option>
            </select>
          </Field>
          <p className="muted-copy">
            Separate local chat histories; real family profiles and safeguards are not connected.
          </p>
        </div>
      )}
      <section className="chat-content" aria-label="Conversation" id="conversation">
        {history.length === 0 ? (
          <div className="chat-welcome">
            <span className="chat-emblem">
              <MessageCircle size={30} />
            </span>
            <h1>How can I help you, {name}?</h1>
            <p className="muted-copy">Start a conversation using a fictional prompt.</p>
            <div className="chat-suggestions">
              {suggestions.map((s) => (
                <Button key={s} variant="secondary" onClick={() => send(s)}>
                  {s}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <div className="chat-messages" aria-live="polite">
            {history.map((m, i) => (
              <div className="chat-turn" key={i}>
                <div className="chat-user">
                  <strong>You</strong>
                  <p>{m.input}</p>
                </div>
                <div className="chat-assistant">
                  <strong>{brand.name} · Scripted preview</strong>
                  <p>{m.response}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      <form
        className="chat-composer"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <Field id="personal-prompt" label={'Message ' + brand.name}>
          <textarea
            id="personal-prompt"
            className="ui-input"
            value={input}
            maxLength={1000}
            onChange={(e) => setInput(e.target.value)}
            placeholder="What would you like help with?"
            rows={2}
          />
        </Field>
        <Button type="submit" disabled={!input.trim()} aria-label="Send message">
          <ArrowUp size={20} />
        </Button>
      </form>
      <p className="chat-note">
        Scripted development preview · No live model, memory, or private data processing. Use
        fictional prompts only.
      </p>
    </div>
  );
}
export function PersonalHome() {
  const { state } = usePreview();
  const selected = resolveScope(state, state.active);
  if (!state.identityId)
    return (
      <EmptyState
        title="Your personal intelligence"
        description="Log in or create an account to begin."
        action={
          <Link href="/sign-in" className={buttonClass()}>
            Log in
          </Link>
        }
      />
    );
  if (!selected || selected.workspace.product !== 'personal')
    return <WorkspaceDirectory product="personal" />;
  const name =
    state.identities.find((i) => i.id === state.identityId)?.displayName.split(' ')[0] ?? 'there';
  return (
    <Chat
      key={selected.workspace.id + ':' + state.identityId}
      name={name}
      family={activeExperience(state) === 'family'}
    />
  );
}
