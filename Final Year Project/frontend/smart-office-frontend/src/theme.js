import { createTheme } from '@mui/material/styles';

// NITTE Brand Colors - matching login page aesthetics
export const brandColors = {
  primary: '#1a237e',        // Deep blue
  primaryLight: '#0d47a1',   // Lighter blue
  primaryDark: '#000051',    // Darker blue
  secondary: '#1565c0',      // Accent blue
  background: '#f5f7fa',     // Light background
  cardBg: 'rgba(255, 255, 255, 0.95)',
  overlay: 'linear-gradient(135deg, rgba(0,0,0,0.4) 0%, rgba(0,50,100,0.5) 100%)',
  gradient: 'linear-gradient(135deg, #1a237e 0%, #0d47a1 100%)',
  gradientHover: 'linear-gradient(135deg, #0d47a1 0%, #1565c0 100%)',
  success: '#4caf50',
  warning: '#ff9800',
  error: '#f44336',
  info: '#2196f3',
  text: {
    primary: '#2c3e50',      // Darker for better contrast
    secondary: '#5a6c7d',    // Medium gray
    light: '#95a5a6',        // Light gray
    white: '#ffffff',        // Pure white
  }
};

// Create MUI theme
export const theme = createTheme({
  palette: {
    primary: {
      main: brandColors.primary,
      light: brandColors.primaryLight,
      dark: brandColors.primaryDark,
    },
    secondary: {
      main: brandColors.secondary,
    },
    background: {
      default: brandColors.background,
      paper: '#ffffff',
    },
    text: {
      primary: brandColors.text.primary,
      secondary: brandColors.text.secondary,
      disabled: brandColors.text.light,
    },
    success: {
      main: brandColors.success,
    },
    warning: {
      main: brandColors.warning,
    },
    error: {
      main: brandColors.error,
    },
    info: {
      main: brandColors.info,
    },
  },
  typography: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Roboto", "Oxygen", "Ubuntu", "Cantarell", "Fira Sans", "Droid Sans", "Helvetica Neue", sans-serif',
    h4: {
      fontWeight: 700,
      color: brandColors.text.primary,
    },
    h5: {
      fontWeight: 600,
      color: brandColors.text.primary,
    },
    h6: {
      fontWeight: 600,
      color: brandColors.text.primary,
    },
    body1: {
      color: brandColors.text.primary,
    },
    body2: {
      color: brandColors.text.secondary,
    },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: 8,
          fontWeight: 600,
          padding: '10px 24px',
        },
        contained: {
          boxShadow: '0 4px 15px rgba(26, 35, 126, 0.3)',
          '&:hover': {
            boxShadow: '0 6px 20px rgba(26, 35, 126, 0.4)',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
          transition: 'transform 0.2s ease-in-out, box-shadow 0.2s ease-in-out',
          '&:hover': {
            transform: 'translateY(-4px)',
            boxShadow: '0 8px 30px rgba(0, 0, 0, 0.12)',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 12,
        },
        elevation1: {
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.08)',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 8,
            '&:hover fieldset': {
              borderColor: brandColors.primary,
            },
            '&.Mui-focused fieldset': {
              borderColor: brandColors.primary,
            },
          },
          '& .MuiInputLabel-root.Mui-focused': {
            color: brandColors.primary,
          },
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          background: brandColors.gradient,
          boxShadow: '0 2px 10px rgba(26, 35, 126, 0.2)',
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          background: 'linear-gradient(180deg, #1a237e 0%, #0d47a1 100%)',
          color: '#ffffff',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          fontWeight: 600,
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          fontWeight: 700,
        },
      },
    },
  },
});

export default theme;
