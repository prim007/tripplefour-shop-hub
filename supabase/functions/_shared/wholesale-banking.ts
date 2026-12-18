export async function wholesaleBankingResponse(
  authenticate: () => Promise<string | null>,
  isApproved: (userId: string) => Promise<boolean>,
): Promise<{ status: number; body: Record<string, string> }> {
  const userId = await authenticate();
  if (!userId) return { status: 401, body: { error: "Sign in required" } };
  if (!(await isApproved(userId))) {
    return { status: 403, body: { error: "Approved partner access required" } };
  }
  return {
    status: 200,
    body: {
      account_name: "Lëf Labs",
      bank: "Absa",
      branch_code: "632005",
      account_number: "4078121856",
      account_type: "Cheque",
    },
  };
}