// Rows from the first edition keep their original user-owned profile and signups.
export const ownedCharactersSQL = `
  SELECT user_id, COALESCE(primary_id, 'principal') AS id, name, rank
  FROM guild_characters
  UNION ALL
  SELECT user_id, id, name, rank FROM guild_companions
`;

export const activeCharacterSQL = `
  SELECT COALESCE(active_id, primary_id, 'principal')
  FROM guild_characters WHERE user_id = ?
`;
