import React, { useMemo, useState } from 'react';
import {
  Link,
  useLoaderData,
  useNavigate,
  useRevalidator,
  useSearchParams,
} from 'react-router';
import { Trans, useTranslation } from 'react-i18next';
import { useAtomValue } from 'jotai';
import EyeIcon from 'lucide-react/dist/esm/icons/eye';
import EyeOffIcon from 'lucide-react/dist/esm/icons/eye-off';
import ExternalLinkIcon from 'lucide-react/dist/esm/icons/external-link';

import { styled } from '/stitches.config';
import {
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  Center,
  Flex,
  Heading,
  Input,
  Select,
  Tabs,
  Text,
} from '/imports/ui/core';

import { currentUserAtom, isDesktopAtom, roleAtom } from '/imports/state';
import { call } from '../../../api/_utils/shared';
import { message } from '/imports/ui/generic/message';
import { getImageUrl } from '/imports/ui/utils/imageHelper';
import { startViewAs } from '/imports/utils/viewAs';
import { sitePath } from '/imports/api/_utils/paths';

import UsageReport from './UsageReport';
import UserDialog, {
  LinkPill,
  ListedLine,
  listedKey,
  memberName,
  profilePath,
  type Member,
} from './UserDialog';
import {
  ConvertAliasModal,
  CreateAliasModal,
  DeleteAliasModal,
} from './AliasDialogs';
import Boxling from './Boxling';

// In the address: /admin/users?user=<username> opens that user's dialog.
// A profile page's gear links here (EditButton.tsx).
export const USER_PARAM = 'user';

const compareUsersByDate = (a, b) => {
  const rawA = a.joinDate || a.createdAt;
  const rawB = b.joinDate || b.createdAt;
  const dateA = rawA ? new Date(rawA) : new Date(0);
  const dateB = rawB ? new Date(rawB) : new Date(0);
  return dateA - dateB;
};

// One user: the picture and name lead to the public profile, as on the
// organizers page; "Hantera" opens everything else (UserDialog).
const Row = styled('li', {
  alignItems: 'center',
  background: 'white',
  borderRadius: 'var(--cocoso-radius-kort)',
  display: 'flex',
  gap: '1rem',
  listStyle: 'none',
  marginBottom: '0.75rem',
  padding: '1rem 1.25rem',
  '@media (max-width: 720px)': {
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    padding: '1rem',
  },
});

const Who = styled('div', {
  flex: '1 1 0',
  minWidth: 0,
  '& .name': {
    color: 'inherit',
    fontSize: '1.05rem',
    fontWeight: 700,
    marginRight: '0.5rem',
    textDecoration: 'none',
    '&:hover': { textDecoration: 'underline' },
  },
  '& .contact': {
    color: 'var(--cocoso-mylla-soft)',
    fontSize: '0.875rem',
    margin: '0.15rem 0 0.35rem',
    overflowWrap: 'anywhere',
  },
});

const Badges = styled('span', {
  display: 'inline-flex',
  flexWrap: 'wrap',
  gap: '0.35rem',
  verticalAlign: 'middle',
});

const RowActions = styled('div', {
  alignItems: 'center',
  display: 'flex',
  flex: 'none',
  gap: '0.5rem',
  '@media (max-width: 720px)': { flexBasis: '100%' },
});

function MemberRow({
  member,
  onManage,
}: {
  member: Member;
  onManage: (member: Member) => void;
}) {
  const [t] = useTranslation('members');
  const name = memberName(member);
  const listed = listedKey(member);

  return (
    <Row>
      <Link to={profilePath(member)} aria-hidden tabIndex={-1}>
        <Avatar
          borderRadius="50%"
          name={name}
          size="md"
          src={getImageUrl(member.avatar, 'small')}
        />
      </Link>
      <Who>
        <Link className="name" to={profilePath(member)}>
          {name}
        </Link>
        <Badges>
          {/* An alias is always an organizer: its role says nothing */}
          {member.isAlias ? (
            <Badge colorScheme="blue" size="sm">
              {t('alias.label').toLowerCase()}
            </Badge>
          ) : (
            <Badge size="sm">{t(`roles.${member.role}`).toLowerCase()}</Badge>
          )}
          {member.isOrganizer && !member.isAlias && (
            <Badge colorScheme="green" size="sm">
              {t('organizer').toLowerCase()}
            </Badge>
          )}
          {member.isInvited && (
            <Badge colorScheme="tegel" size="sm">
              {t('alias.invited').toLowerCase()}
            </Badge>
          )}
        </Badges>
        <p className="contact">
          @{member.username}
          {member.isAlias
            ? ` · ${t('alias.noLogin')}`
            : member.email && ` · ${member.email}`}
        </p>
        {/* Nothing to say about someone who is neither organizer nor admin */}
        {listed !== 'no' && (
          <ListedLine listed={member.isListed}>
            {member.isListed ? (
              <EyeIcon aria-hidden />
            ) : (
              <EyeOffIcon aria-hidden />
            )}
            <span>{t(`listed.${listed}`)}</span>
          </ListedLine>
        )}
      </Who>
      <RowActions>
        <LinkPill to={profilePath(member)}>
          <ExternalLinkIcon aria-hidden />
          {t('row.profile')}
        </LinkPill>
        <Button size="sm" onClick={() => onManage(member)}>
          {t('row.manage')}
        </Button>
      </RowActions>
    </Row>
  );
}

export default function Members() {
  const currentUser = useAtomValue(currentUserAtom);
  const isDesktop = useAtomValue(isDesktopAtom);
  const role = useAtomValue(roleAtom);
  const { members } = useLoaderData();
  const revalidator = useRevalidator();
  const [sortBy, setSortBy] = useState('join-date');
  const [filterWord, setFilterWord] = useState('');
  const [userForUsageReport, setUserForUsageReport] = useState<Member | null>(
    null
  );
  const [creatingAlias, setCreatingAlias] = useState(false);
  const [aliasToDelete, setAliasToDelete] = useState<Member | null>(null);
  const [aliasToConvert, setAliasToConvert] = useState<Member | null>(null);
  const [t, i18n] = useTranslation('members');
  const [tc] = useTranslation('common');
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const filterOptions = useMemo(
    () => [
      { label: t('all'), value: 'all' },
      { label: t('roles.participant'), value: 'participant' },
      { label: t('roles.contributor'), value: 'contributor' },
      { label: t('roles.admin'), value: 'admin' },
      { label: t('organizer'), value: 'organizer' },
      { label: t('alias.label'), value: 'alias' },
    ],
    [t]
  );

  const sortOptions = useMemo(
    () => [
      { label: t('form.sort.date'), value: 'join-date' },
      { label: t('form.sort.user'), value: 'username' },
    ],
    [t]
  );

  const safeMembers: Member[] = members || [];

  // One search parameter set or removed, the others kept
  const setParam = (key: string, value: string | null) =>
    setSearchParams((params) => {
      const next = new URLSearchParams(params);
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
      return next;
    });

  // The user whose dialog is open, always as the list has them now
  const openUsername = searchParams.get(USER_PARAM);
  const openMember = useMemo(
    () =>
      (openUsername &&
        safeMembers.find((member) => member.username === openUsername)) ||
      null,
    [safeMembers, openUsername]
  );
  const closeDialog = () => setParam(USER_PARAM, null);

  const fail = (error: any) =>
    message.error(error.reason || error.message || error.error);

  // Admins stay admins: the server only moves someone between verified
  // and not, or up to admin
  const setRole = async (member: Member, newRole: Member['role']) => {
    const method = {
      participant: 'setAsParticipant',
      contributor: 'setAsContributor',
      admin: 'setAsAdmin',
    }[newRole];
    try {
      await call(method, member.id);
      revalidator.revalidate();
      message.success(
        t(`message.success.${newRole}`, { username: memberName(member) })
      );
    } catch (error: any) {
      fail(error);
    }
  };

  const setOrganizer = async (member: Member, isOrganizer: boolean) => {
    try {
      await call('setOrganizer', member.id, isOrganizer);
      revalidator.revalidate();
      message.success(
        t(`message.success.${isOrganizer ? 'organizer' : 'notOrganizer'}`, {
          username: memberName(member),
        })
      );
    } catch (error: any) {
      fail(error);
    }
  };

  const setPublic = async (member: Member, isPublic: boolean) => {
    try {
      await call('setProfilePublicAsAdmin', member.id, isPublic);
      revalidator.revalidate();
      message.success(
        t(`message.success.${isPublic ? 'shown' : 'hidden'}`, {
          username: memberName(member),
        })
      );
    } catch (error: any) {
      fail(error);
    }
  };

  const viewAs = async (member: Member) => {
    try {
      await startViewAs(member.id, member.username);
      message.success(t('viewAs.started', { username: member.username }));
      navigate('/');
    } catch (error: any) {
      fail(error);
    }
  };

  const resendInvite = async (member: Member) => {
    try {
      await call('resendAccountInvite', member.id, i18n.language);
      message.success(t('alias.convert.resent', { email: member.email }));
    } catch (error: any) {
      message.error(
        error?.error === 'email-failed'
          ? t('alias.convert.errors.email-failed')
          : error.reason || error.error
      );
    }
  };

  const membersFiltered = useMemo(() => {
    const word = filterWord.trim().toLowerCase();
    if (!word) return safeMembers;
    // An alias has no email address, but a name
    return safeMembers.filter((member) =>
      [member.username, member.email, member.name].some(
        (value) => value && value.toLowerCase().includes(word)
      )
    );
  }, [safeMembers, filterWord]);

  const membersSorted = useMemo(() => {
    const copy = [...membersFiltered];
    switch (sortBy) {
      case 'username':
        return copy.sort((a, b) =>
          (a.username || '').localeCompare(b.username || '')
        );
      case 'join-date':
      default:
        return copy.sort(compareUsersByDate).reverse();
    }
  }, [membersFiltered, sortBy]);

  const show = searchParams.get('show');

  const membersRendered = useMemo(
    () =>
      membersSorted.filter(
        (m) =>
          !show ||
          show === 'all' ||
          show === m.role ||
          // Everyone made an organizer, and whoever else is on the
          // organizers page (the admins who show their profile)
          (show === 'organizer' && (m.isOrganizer || m.isListed)) ||
          (show === 'alias' && m.isAlias)
      ),
    [membersSorted, show]
  );

  const tabs = useMemo(
    () =>
      filterOptions.map((item) => ({
        title: item.label,
        onClick: () => setParam('show', item.value),
      })),
    [filterOptions]
  );

  const tabIndex = show
    ? filterOptions.findIndex((opt) => opt.value === show)
    : 0;

  if (!currentUser || role !== 'admin') {
    return (
      <Center>
        <Alert message={tc('message.access.deny')} type="warning" />
      </Center>
    );
  }

  return (
    <>
      <Tabs tabs={tabs} index={tabIndex} />

      <Boxling mb="4" mt="8">
        <Heading size="md" css={{ marginBottom: '0.5rem' }}>
          <span
            style={{
              fontSize: '150%',
            }}
          >
            {membersRendered.length}
          </span>{' '}
          <Trans
            i18nKey={`admin:users.${
              membersRendered.length > 1 ? 'usersListed' : 'userListed'
            }`}
          />
        </Heading>

        <Box mb="2">
          <Text fontSize="sm">{tc('labels.filterAndSort')}</Text>
        </Box>

        <Flex direction={isDesktop ? 'row' : 'column'} w="100%">
          <Box
            pr={isDesktop ? '4' : '0'}
            pb={isDesktop ? '0' : '2'}
            css={{
              flexBasis: '60%',
            }}
          >
            <Input
              placeholder={t('form.holder')}
              value={filterWord}
              onChange={(event) => setFilterWord(event.target.value)}
            />
          </Box>
          <Box css={{ flexBasis: '40%' }}>
            <Select
              name="sorter"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              {sortOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </Box>
        </Flex>

        <Flex align="center" gap="2" mt="4" wrap="wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setCreatingAlias(true)}
          >
            {t('alias.create.title')}
          </Button>
          {/* The same people as the public see them */}
          <LinkPill to={sitePath('people')}>
            <ExternalLinkIcon aria-hidden />
            {t('row.organizersPage')}
          </LinkPill>
        </Flex>
        <Box mt="2">
          <Text fontSize="sm">{t('alias.helper')}</Text>
        </Box>
      </Boxling>

      <ul style={{ margin: 0, padding: 0 }}>
        {membersRendered.map((member) => (
          <MemberRow
            key={member.id}
            member={member}
            onManage={(m) => setParam(USER_PARAM, m.username)}
          />
        ))}
      </ul>

      {/* What opens from the dialog takes its place: one dialog at a time */}
      <UserDialog
        member={openMember}
        onClose={closeDialog}
        onRole={setRole}
        onOrganizer={setOrganizer}
        onPublic={setPublic}
        onViewAs={viewAs}
        onResendInvite={resendInvite}
        onUsageReport={(member) => {
          closeDialog();
          setUserForUsageReport(member);
        }}
        onConvertAlias={(member) => {
          closeDialog();
          setAliasToConvert(member);
        }}
        onDeleteAlias={(member) => {
          closeDialog();
          setAliasToDelete(member);
        }}
      />

      <UsageReport
        user={userForUsageReport}
        onClose={() => setUserForUsageReport(null)}
      />

      <CreateAliasModal
        open={creatingAlias}
        onClose={() => setCreatingAlias(false)}
        onCreated={(alias) => {
          setCreatingAlias(false);
          // Straight to its profile, to add a picture and the rest
          navigate(`${sitePath(`@${alias.username}`)}?edit=true`);
        }}
      />
      <ConvertAliasModal
        alias={aliasToConvert}
        onClose={() => setAliasToConvert(null)}
        onConverted={() => {
          setAliasToConvert(null);
          revalidator.revalidate();
        }}
      />
      <DeleteAliasModal
        alias={aliasToDelete}
        onClose={() => setAliasToDelete(null)}
        onDeleted={() => {
          setAliasToDelete(null);
          revalidator.revalidate();
        }}
      />
    </>
  );
}
