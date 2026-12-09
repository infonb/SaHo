import type { ReactNode } from 'react';
import {
  LuBell,
  LuBookMarked,
  LuBookOpen,
  LuCalendarDays,
  LuClipboardList,
  LuDatabase,
  LuFileText,
  LuGraduationCap,
  LuHandHeart,
  LuHeartHandshake,
  LuHouse,
  LuLayers,
  LuLayoutDashboard,
  LuMap,
  LuMapPin,
  LuMapPinned,
  LuSchool,
  LuShieldCheck,
  LuTrees,
  LuUsers,
} from 'react-icons/lu';

/** One place that describes the app's navigation. Sidebar and topbar both read it. */
export type NavItem = {
  label: string;
  to: string;
  icon: ReactNode;
  /** Extra path prefixes that should light this item up. */
  match?: string[];
};

export type NavGroup = { title: string; items: NavItem[] };

export const mainNav: NavItem[] = [
  { label: 'Dashboard', to: '/dashboard', icon: <LuHouse /> },
  { label: 'Students', to: '/students', icon: <LuGraduationCap />, match: ['/view-students', '/add-student'] },
  { label: 'Student marks', to: '/marks', icon: <LuClipboardList /> },
  { label: 'Sponsors', to: '/sponsors', icon: <LuHandHeart /> },
  { label: 'Events', to: '/reminders', icon: <LuBell /> },
];

export const studentNav: NavItem[] = [{ label: 'My dashboard', to: '/student/dashboard', icon: <LuLayoutDashboard /> }];

export const mastersIcon = <LuDatabase />;

export const masterGroups: NavGroup[] = [
  {
    title: 'Location',
    items: [
      { label: 'States', to: '/masters/state', icon: <LuMapPinned /> },
      { label: 'Districts', to: '/masters/district', icon: <LuMap /> },
      { label: 'Mandals', to: '/masters/mandal', icon: <LuMapPin /> },
      { label: 'Villages', to: '/masters/village', icon: <LuTrees /> },
      { label: 'Schools', to: '/masters/school', icon: <LuSchool /> },
    ],
  },
  {
    title: 'Education',
    items: [
      { label: 'Courses', to: '/masters/course', icon: <LuBookOpen /> },
      { label: 'Classes', to: '/masters/class', icon: <LuLayers /> },
      { label: 'Subjects', to: '/masters/subject', icon: <LuBookMarked /> },
      { label: 'Course subjects', to: '/masters/courseSubject', icon: <LuFileText /> },
    ],
  },
  {
    title: 'General',
    items: [
      { label: 'Academic years', to: '/masters/academicYear', icon: <LuCalendarDays /> },
      { label: 'Castes', to: '/masters/caste', icon: <LuUsers /> },
      { label: 'Relationships', to: '/masters/relationship', icon: <LuHeartHandshake /> },
    ],
  },
];

export const adminNav: NavItem = { label: 'Admin access', to: '/admins', icon: <LuShieldCheck /> };

export function isNavActive(item: NavItem, pathname: string) {
  return [item.to, ...(item.match ?? [])].some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/* ---------- Breadcrumbs ---------- */

export type Crumb = { label: string; to?: string; icon?: ReactNode };

const ACTION_LABELS: Record<string, Record<string, string>> = {
  '/students': { add: 'Add student', edit: 'Edit student' },
  '/sponsors': { add: 'Add sponsor', edit: 'Edit sponsor', view: 'Sponsor profile', assign: 'Assign sponsor' },
  '/reminders': { create: 'New event', view: 'Event details' },
  '/marks': { add: 'Add marks' },
  '/volunteers': { add: 'Add volunteer', edit: 'Edit volunteer' },
};

/** Where the user is, as a short trail such as "Students › Add student". */
export function crumbsFor(pathname: string): Crumb[] {
  if (pathname === '/add-student')
    return [{ label: 'Students', to: '/students', icon: mainNav[1].icon }, { label: 'Add student' }];

  const master = masterGroups.flatMap((group) => group.items).find((item) => isNavActive(item, pathname));
  if (master) return [{ label: 'Master data', icon: mastersIcon }, { label: master.label }];

  if (pathname.startsWith('/volunteers')) {
    const action = pathname.split('/')[2];
    const label = action ? ACTION_LABELS['/volunteers'][action] : undefined;
    const icon = <LuUsers />;
    return label ? [{ label: 'Volunteers', to: '/volunteers', icon }, { label }] : [{ label: 'Volunteers', icon }];
  }

  const item = [...mainNav, adminNav, ...studentNav].find((nav) => isNavActive(nav, pathname));
  if (!item) return [{ label: 'Dashboard', icon: mainNav[0].icon }];

  const action = pathname.split('/')[2];
  const actionLabel = action ? ACTION_LABELS[item.to]?.[action] : undefined;
  return actionLabel
    ? [{ label: item.label, to: item.to, icon: item.icon }, { label: actionLabel }]
    : [{ label: item.label, icon: item.icon }];
}
