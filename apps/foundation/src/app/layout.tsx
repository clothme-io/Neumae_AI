import type { Metadata } from 'next';
import { brand } from '@neumae/brand';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import './globals.css';
import { ConnectedAccountProvider, WorkspacePreviewProvider } from '@neumae/account/tenancy';
import {
  ContributorPreviewProvider,
  ProposalPreviewProvider,
  ReleaseCandidatePreviewProvider,
} from '@/modules/labs';
import { DatasetPreviewProvider } from '@/modules/datasets';
export const metadata: Metadata = {
  title: { default: brand.name, template: `%s · ${brand.name}` },
  description: 'Frontend development preview for the Neumae ecosystem.',
  icons: { icon: brand.assets.symbol },
};
const themeBoot = `try{var t=localStorage.getItem('neumae-theme');var d=document.documentElement;if(t==='light'||t==='dark'){d.dataset.theme=t}else{d.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}}catch(e){}`;
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
      </head>
      <body>
        <ConnectedAccountProvider>
          <WorkspacePreviewProvider surface="foundation">
            <ContributorPreviewProvider>
              <DatasetPreviewProvider>
                <ProposalPreviewProvider>
                  <ReleaseCandidatePreviewProvider>{children}</ReleaseCandidatePreviewProvider>
                </ProposalPreviewProvider>
              </DatasetPreviewProvider>
            </ContributorPreviewProvider>
          </WorkspacePreviewProvider>
        </ConnectedAccountProvider>
      </body>
    </html>
  );
}
