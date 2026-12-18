import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/context/AuthContext";

type WholesaleBanking = {
  account_name: string;
  bank: string;
  branch_code: string;
  account_number: string;
  account_type: string;
};

export function useWholesaleBanking() {
  const { user, session, loading } = useAuth();
  const query = useQuery({
    queryKey: ["wholesale-banking", user?.id, session?.access_token],
    enabled: !loading && Boolean(user),
    retry: false,
    gcTime: 0,
    queryFn: async (): Promise<WholesaleBanking> => {
      const { data, error } = await supabase.functions.invoke("get-wholesale-banking");
      if (error || !data?.account_number) throw new Error("Approved partner access is required, or banking details are temporarily unavailable.");
      return data;
    },
  });
  return { ...query, data: user && !loading ? query.data : undefined };
}