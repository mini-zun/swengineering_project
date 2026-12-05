import { createContext, useContext } from 'react'

export const ThemeEditingContext = createContext(null)
export const useThemeEditor = () => useContext(ThemeEditingContext)
