'use client';
import { useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import type { NgoMarker } from '@/components/map/LiveMap';

const LiveMap = dynamic(() => import('@/components/map/LiveMap'), { ssr: false });

interface Props {
  ngos?: NgoMarker[];
}

export default function DonorMapSection({ ngos = [] }: Props) {
  const router = useRouter();

  const handleNgoClick = useCallback((ngo: NgoMarker) => {
    toast.success(`📬 Posting a donation to ${ngo.org_name}...`);
    router.push(`/donor/donations/new?ngoId=${ngo.id}`);
  }, [router]);

  return (
    <LiveMap
      ngos={ngos}
      onNgoClick={handleNgoClick}
      height="300px"
      darkMode
    />
  );
}
