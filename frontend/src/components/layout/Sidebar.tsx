import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LuChevronDown, LuLogOut } from 'react-icons/lu';
import { useAuth } from '../../context/AuthContext';
import { adminNav, isNavActive, mainNav, masterGroups, mastersIcon, studentNav, type NavItem } from './navigation';

type SidebarProps = {
  open: boolean;
  /** Closes the drawer after a tap on small screens. */
  onMobileNavigate?: () => void;
  /** Opens the rail when a collapsed group is chosen. */
  onExpand?: () => void;
};

export default function Sidebar({ open, onMobileNavigate, onExpand }: SidebarProps) {
  const { pathname } = useLocation();
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const isStudent = user?.role?.toLowerCase() === 'student';

  const activeGroup = masterGroups.find((group) => group.items.some((item) => isNavActive(item, pathname)))?.title;
  const onMasterRoute = !!activeGroup;
  const [mastersOpen, setMastersOpen] = useState(onMasterRoute);
  // One group open at a time keeps the list short; the current page's group opens itself.
  const [openGroup, setOpenGroup] = useState<string | null>(activeGroup ?? null);

  useEffect(() => {
    if (!activeGroup) return;
    setMastersOpen(true);
    setOpenGroup(activeGroup);
  }, [activeGroup]);

  const toggleMasters = () => {
    if (!open) {
      onExpand?.();
      setMastersOpen(true);
      return;
    }
    setMastersOpen((value) => !value);
  };

  const signOut = () => {
    onMobileNavigate?.();
    logout();
    navigate('/login');
  };

  const renderLink = (item: NavItem) => {
    const active = isNavActive(item, pathname);
    return (
      <li key={item.to}>
        <Link
          className={`ui-navLink${active ? ' isActive' : ''}`}
          to={item.to}
          title={open ? undefined : item.label}
          aria-current={active ? 'page' : undefined}
          onClick={onMobileNavigate}
        >
          <span className="ui-navIcon" aria-hidden="true">
            {item.icon}
          </span>
          <span className="ui-navLabel">{item.label}</span>
        </Link>
      </li>
    );
  };

  return (
    <aside className={`ui-sidebar ${open ? 'isExpanded' : 'isCollapsed'}`} aria-label="Main navigation">
      <nav className="ui-navSection" aria-label="Main">
        <p className="ui-navHeading">Menu</p>
        <ul className="ui-navList">{(isStudent ? studentNav : mainNav).map(renderLink)}</ul>
      </nav>

      {!isStudent ? (
        <nav className="ui-navSection" aria-label="Settings">
          <p className="ui-navHeading">Settings</p>
          <ul className="ui-navList">
            <li>
              <button
                type="button"
                className={`ui-navLink${onMasterRoute ? ' hasActiveChild' : ''}`}
                aria-expanded={open && mastersOpen}
                aria-controls="ui-nav-masters"
                title={open ? undefined : 'Master data'}
                onClick={toggleMasters}
              >
                <span className="ui-navIcon" aria-hidden="true">
                  {mastersIcon}
                </span>
                <span className="ui-navLabel">Master data</span>
                <LuChevronDown className="ui-navChevron" aria-hidden="true" />
              </button>
              {open && mastersOpen ? (
                <div className="ui-navSub" id="ui-nav-masters">
                  {masterGroups.map((group) => {
                    const groupOpen = openGroup === group.title;
                    const groupId = `ui-nav-group-${group.title.toLowerCase()}`;
                    return (
                      <div key={group.title} className="ui-navGroup">
                        <button
                          type="button"
                          className={`ui-navGroupBtn${group.title === activeGroup ? ' hasActiveChild' : ''}`}
                          aria-expanded={groupOpen}
                          aria-controls={groupId}
                          onClick={() => setOpenGroup(groupOpen ? null : group.title)}
                        >
                          <span className="ui-navLabel">{group.title}</span>
                          <span className="ui-navCount">{group.items.length}</span>
                          <LuChevronDown className="ui-navChevron" aria-hidden="true" />
                        </button>
                        {groupOpen ? (
                          <ul className="ui-navList" id={groupId}>
                            {group.items.map((item) => {
                              const active = isNavActive(item, pathname);
                              return (
                                <li key={item.to}>
                                  <Link
                                    className={`ui-navLink${active ? ' isActive' : ''}`}
                                    to={item.to}
                                    aria-current={active ? 'page' : undefined}
                                    onClick={onMobileNavigate}
                                  >
                                    <span className="ui-navLabel">{item.label}</span>
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </li>
            {renderLink(adminNav)}
          </ul>
        </nav>
      ) : null}

      <div className="ui-sidebarFoot">
        <button type="button" className="ui-navLink" onClick={signOut} title={open ? undefined : 'Sign out'}>
          <span className="ui-navIcon" aria-hidden="true">
            <LuLogOut />
          </span>
          <span className="ui-navLabel">Sign out</span>
        </button>
      </div>
    </aside>
  );
}
