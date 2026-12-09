import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { LuChevronRight, LuLogOut, LuMenu, LuSparkles, LuX } from 'react-icons/lu';
import StudentPhoto from '../common/StudentPhoto';
import { useAuth } from '../../context/AuthContext';
import { getMyProfile } from '../../api/studentApi';
import type { StudentView } from '../../types';
import logo from '../../assets/logo.png';
import { crumbsFor, type Crumb } from './navigation';

type TopbarProps = {
  sidebarOpen?: boolean;
  onSidebarToggle?: () => void;
  onAiOpen?: () => void;
  aiOpen?: boolean;
  /** Fixed title for layouts without route-based breadcrumbs. */
  title?: string;
  dashboardPath?: string;
};

export default function Topbar({
  sidebarOpen,
  onSidebarToggle,
  onAiOpen,
  aiOpen = false,
  title,
  dashboardPath = '/dashboard',
}: TopbarProps) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [studentProfile, setStudentProfile] = useState<StudentView | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const userRole = user?.role?.toLowerCase();

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!user?.student_id || userRole !== 'student') {
      setStudentProfile(null);
      return;
    }
    getMyProfile(user.user_id)
      .then((data) => data && setStudentProfile(data))
      .catch(() => {});
  }, [user?.user_id, userRole, user?.student_id]);

  const signOut = () => {
    logout();
    navigate('/login');
  };

  const displayName =
    studentProfile?.studentName ||
    studentProfile?.full_name ||
    user?.username ||
    (userRole === 'student' ? `Student ${user?.student_id}` : 'Admin');

  const crumbs: Crumb[] = title ? [{ label: title }] : crumbsFor(pathname);
  const sectionIcon = crumbs[0]?.icon;

  return (
    <header className="ui-topbar">
      <div className="ui-topbarLeft">
        {typeof sidebarOpen === 'boolean' && onSidebarToggle ? (
          <button
            className="ui-menuBtn"
            type="button"
            aria-label={sidebarOpen ? 'Collapse menu' : 'Expand menu'}
            aria-expanded={sidebarOpen}
            title={sidebarOpen ? 'Collapse menu' : 'Expand menu'}
            onClick={onSidebarToggle}
          >
            {sidebarOpen ? <LuX /> : <LuMenu />}
          </button>
        ) : null}

        <button type="button" className="ui-brandLink" aria-label="SaHo home" onClick={() => navigate(dashboardPath)}>
          <img src={logo} alt="SaHo" />
        </button>

        <div className="ui-here">
          {sectionIcon ? (
            <span className="ui-hereIcon" aria-hidden="true">
              {sectionIcon}
            </span>
          ) : null}
          <ol className="ui-crumbs" aria-label="You are here">
            {crumbs.map((crumb, index) => (
              <li key={`${crumb.label}-${index}`} aria-current={index === crumbs.length - 1 ? 'page' : undefined}>
                {index > 0 ? <LuChevronRight aria-hidden="true" /> : null}
                {crumb.to && index < crumbs.length - 1 ? (
                  <button type="button" onClick={() => navigate(crumb.to!)}>
                    {crumb.label}
                  </button>
                ) : (
                  crumb.label
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="ui-topbarActions">
        {onAiOpen ? (
          <button
            className={`ui-aiBtn${aiOpen ? ' isOpen' : ''}`}
            type="button"
            aria-label="Ask AI assistant"
            aria-pressed={aiOpen}
            onClick={onAiOpen}
          >
            <LuSparkles aria-hidden="true" />
            <span>Ask AI</span>
          </button>
        ) : null}

        <div ref={menuRef} className="ui-userMenu">
          <button
            className="ui-avatarBtn"
            type="button"
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((value) => !value)}
          >
            <StudentPhoto name={displayName} src={studentProfile?.image_url} size="md" />
          </button>

          {menuOpen ? (
            <div className="ui-menu" role="menu">
              <div className="ui-menuHead">
                <div className="ui-menuName">{displayName}</div>
                <div className="ui-menuSub">
                  {userRole === 'student'
                    ? `Student ID ${studentProfile?.student_id ?? user?.student_id}`
                    : user?.email_id}
                </div>
              </div>
              <button className="ui-menuItem isDanger" type="button" role="menuitem" onClick={signOut}>
                <LuLogOut aria-hidden="true" /> Sign out
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
