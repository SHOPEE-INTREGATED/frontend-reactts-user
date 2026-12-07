import { useCallback, useEffect, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AuthContext } from '@/context/useAuth';
import { api, ensureCsrfCookie, setUnauthorizedHandler } from '@/lib/api';
import { clearAllCalculatorDrafts } from '@/lib/calculatorDrafts';
import { clearDashboardViewState } from '@/lib/dashboardViewState';
import { clearOrdersViewState } from '@/lib/ordersViewState';
import { clearPricingViewState } from '@/lib/pricingViewState';
import { clearProductsViewState } from '@/lib/productsViewState';
import { clearStrategyViewState } from '@/lib/strategyViewState';
import type { User } from '@/types/api';

function clearSessionViewStates(): void {
  clearAllCalculatorDrafts();
  clearDashboardViewState();
  clearProductsViewState();
  clearPricingViewState();
  clearOrdersViewState();
  clearStrategyViewState();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSessionViewStates();
      queryClient.setQueryData(['auth-user'], null);
      queryClient.removeQueries({
        predicate: (query) => query.queryKey[0] !== 'auth-user',
      });
    });

    return () => {
      setUnauthorizedHandler(null);
    };
  }, [queryClient]);

  const { data: user = null, isLoading } = useQuery({
    queryKey: ['auth-user'],
    queryFn: async () => {
      try {
        const res = await api.get<{ user: User }>('/api/user');
        return res.data.user;
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60000,
  });

  const login = useCallback(
    async (email: string, password: string, remember = true) => {
      await ensureCsrfCookie();
      const res = await api.post<{ user: User }>('/api/login', { email, password, remember });
      queryClient.setQueryData(['auth-user'], res.data.user);
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    await api.post('/api/logout');
    clearSessionViewStates();
    queryClient.setQueryData(['auth-user'], null);
    queryClient.clear();
  }, [queryClient]);

  const setUserData = useCallback(
    (nextUser: User) => {
      queryClient.setQueryData(['auth-user'], nextUser);
    },
    [queryClient],
  );

  return (
    <AuthContext.Provider value={{ user, loading: isLoading, login, logout, setUserData }}>
      {children}
    </AuthContext.Provider>
  );
}
