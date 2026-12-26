'use client';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@neumae/ui';
import { Foundations } from './foundations';
import { Controls } from './controls';
import { FeedbackDemo } from './feedback-demo';
import { Overlays } from './overlays';
export function Workshop() {
  return (
    <Tabs defaultValue="foundations" className="workshop">
      <TabsList aria-label="Component categories">
        <TabsTrigger value="foundations">Foundations</TabsTrigger>
        <TabsTrigger value="controls">Inputs &amp; actions</TabsTrigger>
        <TabsTrigger value="feedback">Feedback &amp; states</TabsTrigger>
        <TabsTrigger value="overlays">Data &amp; overlays</TabsTrigger>
      </TabsList>
      <TabsContent value="foundations">
        <Foundations />
      </TabsContent>
      <TabsContent value="controls">
        <Controls />
      </TabsContent>
      <TabsContent value="feedback">
        <FeedbackDemo />
      </TabsContent>
      <TabsContent value="overlays">
        <Overlays />
      </TabsContent>
    </Tabs>
  );
}
