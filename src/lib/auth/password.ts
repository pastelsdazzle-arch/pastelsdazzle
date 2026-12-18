import bcrypt from 'bcryptjs';

const COST = 12;

export const hashPassword = (plain: string) => bcrypt.hash(plain, COST);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

// Compared against when the account doesn't exist, so login time doesn't reveal valid emails.
export const DUMMY_HASH = '$2b$12$V7qX7FUpgjDVZOO6d2hlI.C/Uzo0cDH1WpkMTJvE5aATh6MSZCGt6';
