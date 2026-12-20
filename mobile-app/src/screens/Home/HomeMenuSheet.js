import React, { useRef } from "react";
import { Pressable } from "react-native";
import { Text } from "../../components/ui/Text";
import { BottomSheet } from "../../components/ui";
import { makeStyles } from "../../theme";
import { copy } from "./copy";

// The home menu (dev plan H-06): the top-right button opens this sheet in
// place of the old hamburger drawer. Settings is the only item for now; log
// out and account deletion live inside Settings.
//
//   visible, onClose
//   onSelect(item)   "settings". Called once the sheet has finished closing,
//                    so the next screen doesn't slide in under it.
export const MENU_ITEMS = [{ key: "settings", label: copy.menu.settings }];

export default function HomeMenuSheet({ visible, onClose, onSelect }) {
  const styles = useStyles();
  const picked = useRef(null);

  const pick = (key) => {
    picked.current = key;
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onHidden={() => {
        const key = picked.current;
        picked.current = null;
        if (key) onSelect?.(key);
      }}
    >
      {MENU_ITEMS.map((item) => (
        <Pressable
          key={item.key}
          onPress={() => pick(item.key)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.item, pressed && styles.pressed]}
        >
          <Text style={styles.label}>{item.label}</Text>
        </Pressable>
      ))}
    </BottomSheet>
  );
}

const useStyles = makeStyles((t) => ({
  item: {
    minHeight: 52,
    justifyContent: "center",
    paddingHorizontal: t.sp.lg,
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.item,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  pressed: { opacity: 0.6 },
  label: { ...t.text.body, color: t.colors.text },
}));
