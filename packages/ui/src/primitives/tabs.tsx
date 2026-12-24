'use client';
import * as Primitive from '@radix-ui/react-tabs';
import type { ComponentPropsWithRef } from 'react';
export const Tabs = Primitive.Root;
export function TabsList({
  className = '',
  ...props
}: ComponentPropsWithRef<typeof Primitive.List>) {
  return <Primitive.List {...props} className={`ui-tabs-list ${className}`} />;
}
export function TabsTrigger({
  className = '',
  ...props
}: ComponentPropsWithRef<typeof Primitive.Trigger>) {
  return <Primitive.Trigger {...props} className={`ui-tabs-trigger ${className}`} />;
}
export function TabsContent({
  className = '',
  ...props
}: ComponentPropsWithRef<typeof Primitive.Content>) {
  return <Primitive.Content {...props} className={`ui-tabs-content ${className}`} />;
}
