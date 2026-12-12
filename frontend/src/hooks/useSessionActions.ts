import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { disconnectWallet } from "@/services/slowdrop";
import { useAuth } from "@/lib/auth";

export function useSessionActions() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const auth = useAuth();

  const disconnect = async (silent = false) => {
    await disconnectWallet();
    qc.setQueryData(["wallet"], null);
    qc.removeQueries({ queryKey: ["campaigns"] });
    if (!silent) toast("Wallet disconnected");
    navigate("/");
  };

  const logout = async () => {
    await auth.signOutAll();
    await disconnect(true);
    toast("Logged out");
  };

  return { disconnect, logout };
}
