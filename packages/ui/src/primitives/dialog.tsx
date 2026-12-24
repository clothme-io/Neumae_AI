'use client';
import * as Primitive from '@radix-ui/react-dialog';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Button } from './button';
export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;
export function DialogContent({
  title,
  description,
  children,
  ...props
}: Omit<ComponentPropsWithRef<typeof Primitive.Content>, 'title'> & {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="ui-dialog-overlay" />
      <Primitive.Content {...props} className={`ui-dialog ${props.className ?? ''}`}>
        <div className="ui-dialog-heading">
          <Primitive.Title className="ui-dialog-title">{title}</Primitive.Title>
          <Primitive.Close asChild>
            <Button size="icon" variant="ghost" aria-label="Close dialog">
              <span aria-hidden="true" className="ui-close-symbol">
                ×
              </span>
            </Button>
          </Primitive.Close>
        </div>
        <Primitive.Description className="ui-dialog-description">
          {description}
        </Primitive.Description>
        <div className="ui-dialog-body">{children}</div>
      </Primitive.Content>
    </Primitive.Portal>
  );
}
