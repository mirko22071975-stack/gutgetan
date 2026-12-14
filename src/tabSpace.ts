import { createContext, useContext } from 'react';

/** Höhe der (durchscheinenden) Tab-Leiste – Seiten lassen unten so viel Platz, damit nichts verdeckt bleibt. */
export const TabSpace = createContext(0);
export const useTabSpace = () => useContext(TabSpace);
