import { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, User, Palette, CreditCard, Receipt, Plug, Bell, LogOut, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { BillingTab } from "@/components/app/billing/BillingTab";
import { UsagePane } from "@/components/app/billing/UsagePane";
import { settingsReturn } from "@/components/app/settingsNavigation";

type SettingsTab = "profile" | "theme" | "billing" | "usage" | "integrations" | "notifications";

const TABS: SettingsTab[] = [
  "profile",
  "theme",
  "billing",
  "usage",
  "integrations",
  "notifications",
];

export default function Settings() {
  // `?tab=billing` is a real address, so the credits pill and an out-of-credits
  // prompt can send someone straight here rather than to a page they then have
  // to navigate.
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("tab") as SettingsTab | null;
  const [activeTab, setActiveTab] = useState<SettingsTab>(
    requested && TABS.includes(requested) ? requested : "profile",
  );

  const selectTab = (tab: SettingsTab) => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    if (tab === "profile") {
      next.delete("tab");
    } else {
      next.set("tab", tab);
    }
    setSearchParams(next, { replace: true });
  };
  const [isSigningOut, setIsSigningOut] = useState(false);
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      toast({
        title: "Signed out",
        description: "You've been successfully signed out.",
      });
      navigate("/");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to sign out. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSigningOut(false);
    }
  };

  const tabs = [
    { id: "profile" as const, label: "Profile", icon: User },
    { id: "theme" as const, label: "Display", icon: Palette },
    { id: "billing" as const, label: "Billing", icon: CreditCard },
    { id: "usage" as const, label: "Usage", icon: Receipt },
    { id: "integrations" as const, label: "Integrations", icon: Plug, comingSoon: true },
    { id: "notifications" as const, label: "Notifications", icon: Bell, comingSoon: true },
  ];

  return (
    <div className="min-h-full p-4 sm:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Back to whatever this was opened from, which is not always
            somewhere the sidebar can reach: a deliverable canvas is not in
            the chat list, so without this the only way back is the browser's
            own back button. */}
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(settingsReturn(location))}
          className="-ml-2 mb-3 text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          Back
        </Button>
        <h1 className="font-display text-2xl font-bold mb-4 md:mb-8">Settings</h1>

        <div className="flex flex-col gap-4 md:flex-row md:gap-8">
          {/* Sidebar */}
          <div className="shrink-0 md:w-48">
            <nav className="flex gap-1 overflow-x-auto md:block md:space-y-1">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => selectTab(tab.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors md:w-full",
                    activeTab === tab.id
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  )}
                >
                  <tab.icon className="h-4 w-4" />
                  {tab.label}
                  {tab.comingSoon && (
                    <span className="ml-auto text-[10px] bg-muted px-1.5 py-0.5 rounded">Soon</span>
                  )}
                </button>
              ))}
            </nav>
          </div>

          {/* Content */}
          <div className="min-w-0 flex-1">
            <div className="glass rounded-xl p-4 sm:p-6">
              {activeTab === "profile" && (
                <div className="space-y-6">
                  <div>
                    <h2 className="font-medium mb-4">Profile</h2>
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm text-muted-foreground">Email</label>
                        <p className="mt-1">{user?.email}</p>
                      </div>
                      {user?.user_metadata?.username && (
                        <div>
                          <label className="text-sm text-muted-foreground">Username</label>
                          <p className="mt-1">{user.user_metadata.username}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-6 border-t border-border">
                    <Button
                      variant="destructive"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                    >
                      {isSigningOut ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <LogOut className="h-4 w-4 mr-2" />
                      )}
                      Sign out
                    </Button>
                  </div>
                </div>
              )}

              {activeTab === "theme" && (
                <div>
                  <h2 className="font-medium mb-4">Display</h2>
                  <p className="text-sm text-muted-foreground mb-4">
                    Theme toggle coming soon. Currently using dark mode.
                  </p>
                </div>
              )}

              {activeTab === "billing" && <BillingTab />}

              {activeTab === "usage" && <UsagePane />}

              {(activeTab === "integrations" || activeTab === "notifications") && (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">
                    This feature is coming soon.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
