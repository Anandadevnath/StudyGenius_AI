/** Avatar color choices, resolved against the active theme. */
export function getAvatarAccents(colors) {
  return {
    primary: { background: colors.primarySoft, foreground: colors.primary, label: 'Indigo' },
    violet: { background: colors.aiHighlightSoft, foreground: colors.aiHighlight, label: 'Violet' },
    cyan: { background: colors.aiAccentSoft, foreground: colors.aiAccent, label: 'Cyan' },
    green: { background: colors.successSoft, foreground: colors.success, label: 'Green' },
  };
}

export default getAvatarAccents;
