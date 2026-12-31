import { faTerminal } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import SegmentedControl from '@/elements/layout/SegmentedControl.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import Code from '@/elements/typography/Code.tsx';
import Text from '@/elements/typography/Text.tsx';
import { type Branding, CLIENTS, type Client, snippet } from '../lib/clients.ts';
import { useExtTranslations } from '../translations.ts';
import CopyAction from './CopyAction.tsx';

export default function ClientSetupCard({ url, branding }: { url: string; branding: Branding }) {
  const { t } = useExtTranslations();
  const [client, setClient] = useState<Client>('agent');
  const text = snippet(client, url, branding);

  return (
    <TitleCard
      title={t('setup.title', {})}
      icon={<FontAwesomeIcon icon={faTerminal} />}
      rightSection={<CopyAction value={text} />}
    >
      <Stack>
        <div className='@container'>
          {(['horizontal', 'vertical'] as const).map((orientation) => (
            <SegmentedControl
              key={orientation}
              fullWidth
              orientation={orientation}
              className={orientation === 'horizontal' ? '@max-xl:hidden!' : '@xl:hidden!'}
              data={CLIENTS}
              value={client}
              onChange={(value) => setClient(value as Client)}
            />
          ))}
        </div>
        <Text size='sm'>
          {t(`setup.${client}`, {})} {client !== 'web' && t('setup.replace', {})}
        </Text>
        <Code block className='whitespace-pre-wrap [overflow-wrap:anywhere]'>
          {text}
        </Code>
      </Stack>
    </TitleCard>
  );
}
