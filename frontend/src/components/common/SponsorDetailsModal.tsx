import { useEffect, useState, type ReactNode } from 'react';
import type { SponsorView } from '../../types';
import Modal from './Modal';
import { Tag } from '../ui';
import { resolveImageUrl } from '../../utils/imageUrl';

interface SponsorDetailsModalProps {
  open: boolean;
  sponsor: SponsorView | null;
  onClose: () => void;
}

const contribution = (value?: string | null, nationality?: string) => {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return '';
  if (/^[₹$€£¥]/.test(trimmed) || /^[A-Z]{3}\s?\d/.test(trimmed)) return trimmed;
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const currency = nationality?.toLowerCase() === 'indian' ? 'INR' : 'USD';
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(Number(trimmed));
  }
  return trimmed;
};

const formatSponsorDate = (value?: string | null) => {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return '';
  const date = new Date(`${trimmed}T00:00:00`);
  if (Number.isNaN(date.getTime())) return trimmed;
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

function Detail({ label, children }: { label: string; children: ReactNode }) {
  const empty = children === null || children === undefined || children === '';
  return (
    <div>
      <dt>{label}</dt>
      <dd>{empty ? <span className="ui-detailEmpty">Not specified</span> : children}</dd>
    </div>
  );
}

export default function SponsorDetailsModal({ open, sponsor, onClose }: SponsorDetailsModalProps) {
  const resolvedImageUrl = resolveImageUrl(sponsor?.image_url);
  const [imageFailed, setImageFailed] = useState(false);
  const initials =
    String(sponsor?.sponsorName || 'SP')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('') || 'SP';
  const isOrganisation = sponsor?.type === 'Organisation';
  const studentsCount = sponsor?.students_count ?? 0;

  useEffect(() => {
    setImageFailed(false);
  }, [resolvedImageUrl]);

  return (
    <Modal open={open} onClose={onClose} title="Sponsor details" width={720}>
      {sponsor ? (
        <section className="ui-profileView" aria-label="Sponsor profile">
          <div className="ui-profileHead isCompact">
            <div className="ui-photoPreview" aria-hidden="true">
              {resolvedImageUrl && !imageFailed ? (
                <img src={resolvedImageUrl} alt="" onError={() => setImageFailed(true)} />
              ) : (
                <span className="ui-photoInitials">{initials}</span>
              )}
            </div>
            <div className="ui-profileHeadText">
              <strong>{sponsor.sponsorName || 'Unnamed sponsor'}</strong>
              <span>
                {[sponsor.type, sponsor.sponsor_id != null ? `Sponsor #${sponsor.sponsor_id}` : '']
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          </div>

          <dl className="ui-detailGrid">
            <Detail label="Email">{sponsor.email}</Detail>
            <Detail label="Phone">{sponsor.ph_no}</Detail>
            <Detail label={isOrganisation ? 'Founded on' : 'Date of birth'}>{formatSponsorDate(sponsor.dob)}</Detail>
            <Detail label="Nationality">{sponsor.nationality}</Detail>
            <Detail label="Location">{sponsor.loc}</Detail>
            <Detail label="Contribution">{contribution(sponsor.contrib, sponsor.nationality)}</Detail>
            <Detail label="Students sponsored">
              <Tag tone={studentsCount > 0 ? 'green' : 'gray'}>
                {studentsCount} {studentsCount === 1 ? 'student' : 'students'}
              </Tag>
            </Detail>
          </dl>
        </section>
      ) : (
        <div className="ui-detailEmpty">No sponsor information available.</div>
      )}
    </Modal>
  );
}
