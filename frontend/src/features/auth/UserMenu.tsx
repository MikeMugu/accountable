import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, LogOut, Monitor, Moon, Sun } from "lucide-react";
import { useState } from "react";

import { useClearCache } from "../../api/hooks";
import { initials } from "../../lib/initials";
import { chooseTheme, readTheme, type ThemeChoice } from "../../lib/theme";
import { useMe } from "./api";
import { signOut } from "./session";

const THEMES: { value: ThemeChoice; label: string; icon: typeof Sun }[] = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
];

/** The initials button and its menu: who you are, the theme and Sign out (R-USER-4, R-USER-5). */
export function UserMenu() {
  const { data: me } = useMe();
  const [theme, setTheme] = useState(readTheme);
  const clearCache = useClearCache();

  function pickTheme(value: string) {
    const choice = value as ThemeChoice;
    chooseTheme(choice);
    setTheme(choice);
  }

  async function signOutNow() {
    await signOut();
    clearCache(); // R-AUTH-6: the next person sees none of this person's screens
  }

  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button type="button" className="initials-btn" aria-label="Account menu" title={me?.name}>
          {initials(me?.name)}
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="user-menu panel" align="end" sideOffset={8}>
          <div className="user-menu-who">
            <div className="user-menu-name">{me?.name}</div>
            {me?.email ? <div className="user-menu-email">{me.email}</div> : null}
          </div>
          <Menu.Separator className="user-menu-divider" />
          <Menu.Label className="user-menu-heading">Theme</Menu.Label>
          <Menu.RadioGroup value={theme} onValueChange={pickTheme}>
            {THEMES.map(({ value, label, icon: Icon }) => (
              <Menu.RadioItem key={value} value={value} className="user-menu-item">
                <Icon size={15} strokeWidth={1.75} aria-hidden />
                {label}
                <Menu.ItemIndicator className="user-menu-tick">
                  <Check size={15} aria-hidden />
                </Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
          <Menu.Separator className="user-menu-divider" />
          <Menu.Item className="user-menu-item" onSelect={() => void signOutNow()}>
            <LogOut size={15} strokeWidth={1.75} aria-hidden />
            Sign out
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
