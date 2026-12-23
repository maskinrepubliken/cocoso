import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import ExternalLinkIcon from 'lucide-react/dist/esm/icons/external-link';
import PencilIcon from 'lucide-react/dist/esm/icons/pencil';
import EyeIcon from 'lucide-react/dist/esm/icons/eye';
import EyeOffIcon from 'lucide-react/dist/esm/icons/eye-off';

import { styled } from '/stitches.config';
import { Avatar, Button, Checkbox, Modal } from '/imports/ui/core';
import SegmentedToggle from '/imports/ui/generic/SegmentedToggle';
import { getImageUrl } from '/imports/ui/utils/imageHelper';
import { sitePath } from '/imports/api/_utils/paths';

import UserEvents from './UserEvents';

// A row of getSiteMembersForAdmin
export interface Member {
  id: string;
  username: string;
  name?: string;
  email?: string;
  avatar?: string;
  role: 'participant' | 'contributor' | 'admin';
  joinDate?: string | Date;
  isPublic?: boolean;
  isOrganizer: boolean;
  // Shown on the organizers page
  isListed: boolean;
  isAlias: boolean;
  isInvited: boolean;
}

export const memberName = (member?: Member | null) =>
  member?.name || member?.username || '';

export const profilePath = (member: Member) => `/@${member.username}`;

const Head = styled('div', {
  alignItems: 'center',
  display: 'flex',
  gap: '1rem',
  marginBottom: '1rem',
  '& h3': {
    fontFamily: 'var(--cocoso-font-display)',
    fontSize: '1.3rem',
    fontWeight: 600,
    lineHeight: 1.2,
    margin: 0,
  },
  '& p': {
    color: 'var(--cocoso-mylla-soft)',
    fontSize: '0.875rem',
    margin: '0.15rem 0 0',
    overflowWrap: 'anywhere',
  },
});

const Links = styled('div', {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '0.5rem',
});

// A link that looks like the small outline button
export const LinkPill = styled(Link, {
  alignItems: 'center',
  background: 'white',
  border: '1px solid var(--cocoso-colors-theme-200)',
  borderRadius: '999px',
  color: 'var(--cocoso-colors-theme-800)',
  display: 'inline-flex',
  fontFamily: 'var(--cocoso-font-ui)',
  fontSize: '0.875rem',
  fontWeight: 600,
  gap: '0.4rem',
  padding: '0.35rem 0.85rem',
  textDecoration: 'none',
  whiteSpace: 'nowrap',
  '& svg': { flex: 'none', height: '1rem', width: '1rem' },
  '&:hover': { background: 'var(--cocoso-colors-theme-100)' },
});

const Section = styled('section', {
  borderTop: '1px solid var(--cocoso-colors-theme-100)',
  marginTop: '1.25rem',
  paddingTop: '1rem',
  '& > h4': {
    fontFamily: 'var(--cocoso-font-ui)',
    fontSize: '0.8rem',
    fontWeight: 700,
    letterSpacing: '0.04em',
    margin: '0 0 0.6rem',
    textTransform: 'uppercase',
  },
});

const Help = styled('p', {
  color: 'var(--cocoso-mylla-soft)',
  fontSize: '0.875rem',
  lineHeight: 1.4,
  margin: '0.5rem 0 0',
});

// The role switch sits on paper: give its pill a tint to stand on
const SegWrap = styled('div', {
  background: 'var(--cocoso-colors-theme-100)',
  borderRadius: '999px',
  display: 'inline-flex',
  maxWidth: '100%',
});

// Whether they show on the organizers page, said in one line
export const ListedLine = styled('div', {
  alignItems: 'center',
  display: 'flex',
  fontSize: '0.875rem',
  gap: '0.4rem',
  '& svg': { flex: 'none', height: '1rem', width: '1rem' },
  '& a': { color: 'inherit' },
  variants: {
    listed: {
      true: { color: 'var(--cocoso-colors-theme-700)', fontWeight: 600 },
      false: { color: 'var(--cocoso-mylla-soft)' },
    },
  },
});

const Toggles = styled('div', {
  display: 'flex',
  flexDirection: 'column',
  gap: '0.6rem',
  marginBottom: '0.75rem',
});

const EventsBox = styled('div', {
  maxHeight: '16rem',
  overflowY: 'auto',
});

const Confirm = styled('div', {
  background: 'var(--cocoso-colors-theme-100)',
  borderRadius: 'var(--cocoso-radius-kort)',
  marginTop: '0.75rem',
  padding: '0.75rem 1rem',
  '& p': { fontSize: '0.9rem', margin: '0 0 0.6rem' },
  '& > div': { display: 'flex', gap: '0.5rem' },
});

// Why someone is or is not on the organizers page, as a key under
// members:listed
export const listedKey = (member: Member) => {
  if (member.isListed) return 'yes';
  if (member.isOrganizer || member.role === 'admin') return 'hidden';
  return 'no';
};

export interface UserDialogProps {
  member: Member | null;
  onClose: () => void;
  onRole: (member: Member, role: Member['role']) => void;
  onOrganizer: (member: Member, isOrganizer: boolean) => void;
  onPublic: (member: Member, isPublic: boolean) => void;
  onViewAs: (member: Member) => void;
  onUsageReport: (member: Member) => void;
  onResendInvite: (member: Member) => void;
  onConvertAlias: (member: Member) => void;
  onDeleteAlias: (member: Member) => void;
}

// Everything an admin can do with one user, in one place and grouped:
// who it is and the way to their public page, what they may do, whether
// they show among the organizers, their events, and the rarer things
// last. Opened from the members list, and from a profile page's gear
// (/admin/users?user=<username>).
export default function UserDialog({
  member,
  onClose,
  onRole,
  onOrganizer,
  onPublic,
  onViewAs,
  onUsageReport,
  onResendInvite,
  onConvertAlias,
  onDeleteAlias,
}: UserDialogProps) {
  const [t] = useTranslation('members');
  // Making someone an admin cannot be taken back here: ask first
  const [confirmingAdmin, setConfirmingAdmin] = useState(false);
  // What the dialog showed last, kept while it closes
  const [shown, setShown] = useState<Member | null>(member);
  useEffect(() => {
    if (member) {
      setShown(member);
    }
    setConfirmingAdmin(false);
  }, [member]);

  const m = member || shown;
  if (!m) {
    return null;
  }
  const name = memberName(m);
  const listed = listedKey(m);

  return (
    <Modal
      hideFooter
      id="user-dialog"
      open={Boolean(member)}
      size="xl"
      title={t('dialog.title')}
      onClose={onClose}
    >
      <Head>
        <Avatar
          borderRadius="50%"
          name={name}
          size="lg"
          src={getImageUrl(m.avatar, 'small')}
        />
        <div>
          <h3>{name}</h3>
          <p>
            @{m.username}
            {m.isAlias
              ? ` · ${t('alias.noLogin')}`
              : m.email && ` · ${m.email}`}
          </p>
          <p>
            {t('joinedAt', { date: dayjs(m.joinDate).format('D MMM YYYY') })}
          </p>
        </div>
      </Head>

      <Links>
        <LinkPill to={profilePath(m)}>
          <ExternalLinkIcon aria-hidden />
          {t('dialog.viewProfile')}
        </LinkPill>
        <LinkPill to={`${profilePath(m)}?edit=true`}>
          <PencilIcon aria-hidden />
          {t('alias.actions.edit')}
        </LinkPill>
      </Links>

      {!m.isAlias && (
        <Section>
          <h4>{t('dialog.role')}</h4>
          {m.role === 'admin' ? (
            <Help css={{ marginTop: 0 }}>{t('dialog.roleAdminLocked')}</Help>
          ) : (
            <>
              <SegWrap>
                <SegmentedToggle
                  label={t('dialog.role')}
                  value={m.role}
                  choices={[
                    { value: 'participant', label: t('roles.participant') },
                    { value: 'contributor', label: t('roles.contributor') },
                    { value: 'admin', label: t('roles.admin') },
                  ]}
                  onChange={(role) => {
                    if (role === m.role) {
                      return;
                    }
                    if (role === 'admin') {
                      setConfirmingAdmin(true);
                    } else {
                      setConfirmingAdmin(false);
                      onRole(m, role);
                    }
                  }}
                />
              </SegWrap>
              <Help>{t(`dialog.roleHelp.${m.role}`)}</Help>
              {confirmingAdmin && (
                <Confirm>
                  <p>{t('dialog.adminConfirm', { name })}</p>
                  <div>
                    <Button
                      size="sm"
                      onClick={() => {
                        setConfirmingAdmin(false);
                        onRole(m, 'admin');
                      }}
                    >
                      {t('actions.admin')}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setConfirmingAdmin(false)}
                    >
                      {t('alias.cancel')}
                    </Button>
                  </div>
                </Confirm>
              )}
            </>
          )}
        </Section>
      )}

      <Section>
        <h4>{t('dialog.organizerPage')}</h4>
        <Toggles>
          {/* An alias is always an organizer */}
          {!m.isAlias && (
            <Checkbox
              checked={m.isOrganizer}
              onChange={() => onOrganizer(m, !m.isOrganizer)}
            >
              {t('dialog.isOrganizer')}
            </Checkbox>
          )}
          <Checkbox
            checked={Boolean(m.isPublic)}
            onChange={() => onPublic(m, !m.isPublic)}
          >
            {t('dialog.isPublic')}
          </Checkbox>
        </Toggles>
        <ListedLine listed={m.isListed}>
          {m.isListed ? <EyeIcon aria-hidden /> : <EyeOffIcon aria-hidden />}
          {m.isListed ? (
            <Link to={sitePath('people')}>{t('listed.yes')}</Link>
          ) : (
            <span>{t(`listed.${listed}`)}</span>
          )}
        </ListedLine>
        {!m.isListed && <Help>{t(`dialog.listedHelp.${listed}`)}</Help>}
      </Section>

      <Section>
        <h4>{t('dialog.events')}</h4>
        <EventsBox>
          <UserEvents userId={member ? m.id : undefined} />
        </EventsBox>
      </Section>

      <Section>
        <h4>{t('dialog.more')}</h4>
        <Links>
          {m.isInvited && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onResendInvite(m)}
            >
              {t('alias.actions.resend')}
            </Button>
          )}
          {!m.isAlias && m.role !== 'admin' && (
            <Button size="sm" variant="outline" onClick={() => onViewAs(m)}>
              {t('actions.viewAs')}
            </Button>
          )}
          {(m.isAlias || m.role !== 'participant') && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => onUsageReport(m)}
            >
              {t('actions.usageReport')}
            </Button>
          )}
          {m.isAlias && (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onConvertAlias(m)}
              >
                {t('alias.actions.convert')}
              </Button>
              <Button
                colorScheme="red"
                size="sm"
                variant="outline"
                onClick={() => onDeleteAlias(m)}
              >
                {t('alias.actions.delete')}
              </Button>
            </>
          )}
        </Links>
      </Section>
    </Modal>
  );
}
