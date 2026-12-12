import { createContext } from 'react';

// Real values come from the server (/api/config).
export const defaultBrand = { siteName: 'Training Portal', orgName: '', orgAddress: '', notice: '' };
export const Brand = createContext(defaultBrand);
