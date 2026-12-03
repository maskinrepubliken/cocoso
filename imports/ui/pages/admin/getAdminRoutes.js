import { Trans } from 'react-i18next';
import React from 'react';

import { isFeatureEnabled } from '/imports/api/_utils/features';
import { Code } from '/imports/ui/core';

const getMenuLabel = (menuItems, key) => (
  <>
    {menuItems?.find((item) => item.name === key)?.label}
    <Code bg="gray.50" size="xs" ml="2">
      /{key}
    </Code>
  </>
);

const getAdminRoutes = (menuItems) => [
  {
    label: <Trans i18nKey="admin:home" />,
    value: '/admin/home',
    description: <Trans i18nKey="admin:description" />,
  },
  {
    label: <Trans i18nKey="admin:settings.title" />,
    value: '/admin/settings',
    isMulti: true,
    content: [
      {
        label: <Trans i18nKey="admin:info.label" />,
        value: '/admin/settings/organization',
        description: <Trans i18nKey="admin:settings.description" />,
      },
      {
        label: <Trans i18nKey="admin:menu.title" />,
        value: '/admin/settings/menu',
        description: <Trans i18nKey="admin:menu.description" />,
      },
      {
        label: <Trans i18nKey="admin:settings.tabs.design" />,
        value: '/admin/settings/design',
        description: <Trans i18nKey="admin:design.description" />,
      },
      {
        label: <Trans i18nKey="admin:features.title" />,
        value: '/admin/settings/features',
        description: <Trans i18nKey="admin:features.description" />,
      },
    ],
  },

  {
    label: <Trans i18nKey="admin:locations.title" />,
    value: '/admin/locations',
    isMulti: false,
    description: <Trans i18nKey="admin:locations.description" />,
  },
  {
    label: <Trans i18nKey="admin:mirrors.title" />,
    value: '/admin/mirrors',
    isMulti: false,
    description: <Trans i18nKey="admin:mirrors.description" />,
  },
  {
    label: <Trans i18nKey="admin:composable.title" />,
    value: '/admin/composable-pages',
    isMulti: false,
    description: <Trans i18nKey="admin:composable.description" />,
  },
  {
    label: <Trans i18nKey="admin:listings.title" />,
    value: '/admin/listing',
    isMulti: true,
    content: [
      {
        label: getMenuLabel(menuItems, 'activities'),
        value: '/admin/listing/activities',
        description: <Trans i18nKey="admin:menu.info.activities" />,
      },
      {
        label: getMenuLabel(menuItems, 'calendar'),
        value: '/admin/listing/calendar',
        description: <Trans i18nKey="admin:menu.info.calendar" />,
      },
      {
        label: getMenuLabel(menuItems, 'groups'),
        value: '/admin/listing/groups',
        description: <Trans i18nKey="admin:menu.info.groups" />,
      },
      {
        label: getMenuLabel(menuItems, 'info'),
        value: '/admin/listing/info',
        description: <Trans i18nKey="admin:menu.info.info" />,
      },
      {
        label: getMenuLabel(menuItems, 'people'),
        value: '/admin/listing/people',
        description: <Trans i18nKey="admin:menu.info.people" />,
      },
      {
        label: getMenuLabel(menuItems, 'resources'),
        value: '/admin/listing/resources',
        description: <Trans i18nKey="admin:menu.info.resources" />,
      },
      {
        label: getMenuLabel(menuItems, 'works'),
        value: '/admin/listing/works',
        description: <Trans i18nKey="admin:menu.info.works" />,
      },
    ].filter((item) => isFeatureEnabled(item.value.split('/').pop())),
  },
  {
    label: <Trans i18nKey="admin:users.title" />,
    value: '/admin/users',
    description: <Trans i18nKey="admin:users.description" />,
  },
  {
    label: <Trans i18nKey="admin:emails.title" />,
    value: '/admin/emails',
    description: <Trans i18nKey="admin:emails.description" />,
  },
  {
    label: <Trans i18nKey="admin:newsletter.title" />,
    value: '/admin/email-newsletter',
    description: <Trans i18nKey="admin:newsletter.description" />,
  },
  {
    label: <Trans i18nKey="admin:stats.title" />,
    value: '/admin/statistics',
    description: <Trans i18nKey="admin:stats.description" />,
  },
  {
    label: <Trans i18nKey="admin:reports.title" />,
    value: '/admin/reports',
    description: <Trans i18nKey="admin:reports.description" />,
  },
];

export default getAdminRoutes;
