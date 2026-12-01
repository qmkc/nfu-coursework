'use client';

import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import type { ProviderInfo } from '@/lib/types';

export function useProviders() {
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet<{ providers: ProviderInfo[] }>('/providers/list.php')
      .then((data) => setProviders(data.providers))
      .finally(() => setLoading(false));
  }, []);

  return { providers, loading };
}
