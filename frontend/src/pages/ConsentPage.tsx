import { faCheck, faPlug, faTriangleExclamation, faXmark } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Divider, Radio } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { z } from 'zod';
import { httpErrorToHuman } from '@/api/axios.ts';
import getPermissions from '@/api/getPermissions.ts';
import Button from '@/elements/buttons/Button.tsx';
import AccountContentContainer from '@/elements/containers/AccountContentContainer.tsx';
import TitleCard from '@/elements/data-display/TitleCard.tsx';
import Alert from '@/elements/feedback/Alert.tsx';
import Spinner from '@/elements/feedback/Spinner.tsx';
import Group from '@/elements/layout/Group.tsx';
import Stack from '@/elements/layout/Stack.tsx';
import PermissionSelector from '@/elements/PermissionSelector.tsx';
import Code from '@/elements/typography/Code.tsx';
import Text from '@/elements/typography/Text.tsx';
import { apiPermissionsSchema } from '@/lib/schemas/generic.ts';
import { decideConsent, getConsent } from '../api/oauth.ts';
import { type Consent, type PermissionSelection, redirectHost, SCOPES, type Scope } from '../lib/oauth.ts';
import { useExtTranslations } from '../translations.ts';

type Request = NonNullable<Consent['consent']>;
type AvailablePermissions = z.infer<typeof apiPermissionsSchema>;

function defaultPermissions(request: Request, scope: Scope): PermissionSelection {
  return {
    userPermissions: [...request.grantablePermissions.userPermissions],
    adminPermissions: scope === 'full' && request.admin ? [...request.grantablePermissions.adminPermissions] : [],
    serverPermissions: [...request.grantablePermissions.serverPermissions],
  };
}

/**
 * The OAuth authorization endpoint. MCP clients send the browser here; the signed-in user picks a
 * scope and approves or declines, and the browser goes back to the client's redirect URI.
 */
export default function ConsentPage() {
  const { t } = useExtTranslations();
  const { search } = useLocation();
  const query = search.startsWith('?') ? search.slice(1) : search;

  const [request, setRequest] = useState<Request | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [returnTo, setReturnTo] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>('client');
  const [selectedPermissions, setSelectedPermissions] = useState<PermissionSelection>({
    userPermissions: [],
    adminPermissions: [],
    serverPermissions: [],
  });
  const [showPermissions, setShowPermissions] = useState(false);
  const [availablePermissions, setAvailablePermissions] = useState<AvailablePermissions | null>(null);
  const [permissionsLoading, setPermissionsLoading] = useState(false);
  const [permissionsError, setPermissionsError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<'approve' | 'deny' | null>(null);
  // Approving must never happen through a page that frames this one (clickjacking). The panel
  // also sends frame-ancestors 'self', but reverse proxies can drop headers.
  const framed = window.self !== window.top;

  useEffect(() => {
    setRequest(null);
    setError(null);
    setReturnTo(null);
    setShowPermissions(false);
    setAvailablePermissions(null);
    setPermissionsError(null);
    if (framed) return;

    getConsent(query)
      .then(({ redirect, consent }) => {
        // An invalid request goes back to the client only when the user asks, so this page is
        // not an automatic redirector to whatever URI a self-registered client chose.
        if (redirect) {
          setReturnTo(redirect);
          return;
        }
        if (!consent) return;

        const initialScope = consent.requestedScope === 'full' && !consent.admin ? 'client' : consent.requestedScope;
        setRequest(consent);
        setScope(initialScope);
        setSelectedPermissions(defaultPermissions(consent, initialScope));
      })
      .catch((err) => setError(httpErrorToHuman(err)));
  }, [query, framed]);

  const togglePermissions = () => {
    const next = !showPermissions;
    setShowPermissions(next);

    if (!next || availablePermissions || permissionsLoading) {
      return;
    }

    setPermissionsLoading(true);
    setPermissionsError(null);
    getPermissions()
      .then((permissions) => setAvailablePermissions(permissions))
      .catch((err) => setPermissionsError(httpErrorToHuman(err)))
      .finally(() => setPermissionsLoading(false));
  };

  const changeScope = (value: string) => {
    const next = value as Scope;
    setScope(next);
    if (request) {
      setSelectedPermissions(defaultPermissions(request, next));
    }
  };

  const decide = (approve: boolean) => {
    setSubmitting(approve ? 'approve' : 'deny');
    setError(null);

    decideConsent(query, approve, scope, selectedPermissions)
      .then((redirect) => window.location.assign(redirect))
      .catch((err) => {
        setError(httpErrorToHuman(err));
        setSubmitting(null);
      });
  };

  const scopes = SCOPES.filter((option) => option !== 'full' || request?.admin);

  return (
    <AccountContentContainer title={t('consent.title', {})}>
      {(error || framed) && (
        <Alert
          mb='md'
          color='red'
          icon={<FontAwesomeIcon icon={faTriangleExclamation} />}
          title={t('consent.error', {})}
        >
          {framed ? t('consent.framed', {}) : error}
        </Alert>
      )}
      {returnTo && (
        <Alert
          mb='md'
          color='yellow'
          icon={<FontAwesomeIcon icon={faTriangleExclamation} />}
          title={t('consent.error', {})}
        >
          <Stack>
            <Text size='sm'>{t('consent.invalid', { host: redirectHost(returnTo) })}</Text>
            <Group>
              <Button variant='default' onClick={() => window.location.assign(returnTo)}>
                {t('consent.return', { host: redirectHost(returnTo) })}
              </Button>
            </Group>
          </Stack>
        </Alert>
      )}
      {!request ? (
        !error && !framed && !returnTo && <Spinner.Centered />
      ) : (
        <TitleCard
          title={t('consent.heading', { client: request.clientName })}
          icon={<FontAwesomeIcon icon={faPlug} />}
        >
          <Stack gap='lg'>
            <div className='grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-6 items-start'>
              <Stack gap='md'>
                <Text size='sm'>{t('consent.description', { client: request.clientName })}</Text>
                <div>
                  <Text size='sm' c='dimmed'>
                    {t('consent.redirect', { host: request.redirectHost })}
                  </Text>
                  <Code block className='whitespace-pre-wrap [overflow-wrap:anywhere]'>
                    {request.redirectUri}
                  </Code>
                </div>
                {request.loopback && (
                  <Alert color='yellow' icon={<FontAwesomeIcon icon={faTriangleExclamation} />}>
                    {t('consent.loopback', {})}
                  </Alert>
                )}
              </Stack>
              <Stack gap='md'>
                <Radio.Group label={t('consent.scope', {})} value={scope} onChange={changeScope}>
                  <Stack mt='xs' gap='sm'>
                    {scopes.map((option) => (
                      <Radio
                        key={option}
                        value={option}
                        label={t(`scopes.${option}.label`, {})}
                        description={t(`scopes.${option}.description`, {})}
                      />
                    ))}
                  </Stack>
                </Radio.Group>
                <Text size='sm' c='dimmed'>
                  {t('consent.apiKey', {})}
                </Text>
              </Stack>
            </div>
            <Divider />
            <div>
              <Group justify='space-between' align='flex-start' wrap='nowrap'>
                <div>
                  <Text size='sm' fw={500}>
                    {t('consent.permissions', {})}
                  </Text>
                  <Text size='xs' c='dimmed'>
                    {t('consent.permissionsDescription', { client: request.clientName })}
                  </Text>
                </div>
                <Button variant='default' onClick={togglePermissions}>
                  {showPermissions ? t('consent.hidePermissions', {}) : t('consent.customize', {})}
                </Button>
              </Group>
              {showPermissions && (
                <div className='mt-4'>
                  {permissionsError ? (
                    <Alert
                      color='red'
                      icon={<FontAwesomeIcon icon={faTriangleExclamation} />}
                      title={t('consent.permissionsError', {})}
                    >
                      {permissionsError}
                    </Alert>
                  ) : permissionsLoading || !availablePermissions ? (
                    <Spinner.Centered />
                  ) : (
                    <Stack gap='md'>
                      <PermissionSelector
                        label={t('consent.userPermissions', {})}
                        permissionsMapType='userPermissions'
                        permissions={availablePermissions.userPermissions}
                        grantablePermissions={request.grantablePermissions.userPermissions}
                        selectedPermissions={selectedPermissions.userPermissions}
                        setSelectedPermissions={(userPermissions) =>
                          setSelectedPermissions((current) => ({ ...current, userPermissions }))
                        }
                      />
                      <PermissionSelector
                        label={t('consent.serverPermissions', {})}
                        permissionsMapType='serverPermissions'
                        permissions={availablePermissions.serverPermissions}
                        grantablePermissions={request.grantablePermissions.serverPermissions}
                        selectedPermissions={selectedPermissions.serverPermissions}
                        setSelectedPermissions={(serverPermissions) =>
                          setSelectedPermissions((current) => ({ ...current, serverPermissions }))
                        }
                      />
                      {request.admin && scope === 'full' && (
                        <PermissionSelector
                          label={t('consent.adminPermissions', {})}
                          permissionsMapType='adminPermissions'
                          permissions={availablePermissions.adminPermissions}
                          grantablePermissions={request.grantablePermissions.adminPermissions}
                          selectedPermissions={selectedPermissions.adminPermissions}
                          setSelectedPermissions={(adminPermissions) =>
                            setSelectedPermissions((current) => ({ ...current, adminPermissions }))
                          }
                        />
                      )}
                      {request.admin && scope !== 'full' && (
                        <Text size='xs' c='dimmed'>
                          {t('consent.adminNeedsFull', {})}
                        </Text>
                      )}
                    </Stack>
                  )}
                </div>
              )}
            </div>
            <Divider />
            <Group justify='flex-end'>
              <Button
                variant='default'
                leftSection={<FontAwesomeIcon icon={faXmark} />}
                disabled={submitting !== null}
                loading={submitting === 'deny'}
                onClick={() => decide(false)}
              >
                {t('consent.deny', {})}
              </Button>
              <Button
                leftSection={<FontAwesomeIcon icon={faCheck} />}
                disabled={submitting !== null}
                loading={submitting === 'approve'}
                onClick={() => decide(true)}
              >
                {t('consent.approve', {})}
              </Button>
            </Group>
          </Stack>
        </TitleCard>
      )}
    </AccountContentContainer>
  );
}
