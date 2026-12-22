import React from "react";
import { View, Text } from "react-native";

interface BrushHighlightProps {
  children: string;
  color?: string; // e.g. '#0052FF', '#8B5CF6', '#10B981', '#F59E0B'
  fontSize?: number;
}

export function BrushHighlight({
  children,
  color = "#0052FF",
  fontSize = 24,
}: BrushHighlightProps) {
  return (
    <View
      style={{
        backgroundColor: color,
        paddingHorizontal: 16,
        paddingVertical: 3,
        borderTopLeftRadius: 18,
        borderBottomRightRadius: 18,
        borderTopRightRadius: 6,
        borderBottomLeftRadius: 8,
        transform: [{ rotate: "-1.5deg" }],
        alignSelf: "center",
        marginVertical: 4,
        marginHorizontal: 4,
        shadowColor: color,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 8,
        elevation: 4,
      }}
    >
      <Text
        style={{
          color: "#FFFFFF",
          fontWeight: "900",
          fontSize: fontSize,
          letterSpacing: -0.5,
          textAlign: "center",
        }}
      >
        {children}
      </Text>
    </View>
  );
}
