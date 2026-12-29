'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, Check, Copy, ExternalLink, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';

interface CertificateRecord {
  _id: string;
  certificateNumber: string;
  hash: string;
  type: 'winner' | 'participant' | 'finalist';
  issueDate: string;
  qrCode?: string;
  verificationUrl?: string;
  isRevoked?: boolean;
  challengeId?: { _id: string; title: string; slug?: string };
  submissionId?: { _id: string; title: string; score?: number };
}

export default function CertificatesPage(): JSX.Element {
  const [certs, setCerts] = useState<CertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .get('/api/certificates/user/my-certificates')
      .then((res) => {
        if (active) setCerts(res.data?.data ?? []);
      })
      .catch((err: any) => {
        if (active) setError(err?.response?.data?.message ?? 'Failed to load certificates.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const copyVerifyHash = async (cert: CertificateRecord) => {
    try {
      const shareUrl = `${window.location.origin}/certificates/verify?hash=${cert.hash}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedId(cert._id);
      toast.success('Verification link copied to clipboard!');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast.error('Failed to copy verification link.');
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Certificates</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Cryptographically verifiable certificates issued for your challenge achievements.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href="/certificates/verify">
            <ExternalLink className="h-4 w-4" /> Verify a Certificate
          </Link>
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      ) : error ? (
        <Card className="p-6 text-center text-red-500">{error}</Card>
      ) : certs.length === 0 ? (
        <Card className="flex flex-col items-center justify-center border border-slate-200 dark:border-white/10 p-14 text-center">
          <Award className="h-12 w-12 text-slate-400" />
          <h2 className="mt-4 text-xl font-semibold text-slate-900 dark:text-white">No certificates earned yet</h2>
          <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Submit solutions to innovation challenges. When a challenge organizer issues a certificate, it will appear here with a QR code and SHA-256 verification hash.
          </p>
          <div className="mt-6">
            <Button asChild>
              <Link href="/challenges">Browse Challenges</Link>
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {certs.map((cert) => (
            <Card key={cert._id} className="flex flex-col border border-slate-200 dark:border-white/10 p-6">
              <div className="flex items-start justify-between gap-2">
                <Badge variant={cert.isRevoked ? 'danger' : cert.type === 'winner' ? 'success' : 'primary'}>
                  {cert.isRevoked ? 'Revoked' : cert.type}
                </Badge>
                <span className="font-mono text-[10px] text-slate-400">{cert.certificateNumber}</span>
              </div>

              <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                {cert.challengeId?.title ?? 'Innovation Challenge'}
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                {cert.submissionId?.title ?? 'Submitted Solution'}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Issued {new Date(cert.issueDate).toLocaleDateString()}
              </p>

              {cert.qrCode && (
                <div className="mt-4 flex justify-center rounded-xl bg-white p-3">
                  <img src={cert.qrCode} alt="Certificate verification QR code" className="h-28 w-28" />
                </div>
              )}

              <div className="mt-5 flex gap-2 pt-2">
                <Button variant="secondary" size="sm" className="flex-1" onClick={() => void copyVerifyHash(cert)}>
                  {copiedId === cert._id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedId === cert._id ? 'Copied' : 'Copy Link'}
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/certificates/verify?hash=${cert.hash}`}>Verify</Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
