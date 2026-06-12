import { styled } from '@mui/material/styles';
import { Box, Card, Paper, Button } from '@mui/material';
import { brandColors } from '../theme';

// Page Container with background
export const PageContainer = styled(Box)(({ theme }) => ({
  minHeight: '100vh',
  background: brandColors.background,
  padding: theme.spacing(3),
  [theme.breakpoints.down('sm')]: {
    padding: theme.spacing(2),
  },
}));

// Gradient Card with glassmorphism effect
export const GlassCard = styled(Card)(({ theme }) => ({
  background: 'rgba(255, 255, 255, 0.98)',
  backdropFilter: 'blur(20px)',
  borderRadius: 16,
  padding: theme.spacing(3),
  boxShadow: '0 8px 32px rgba(26, 35, 126, 0.12)',
  border: '1px solid rgba(255, 255, 255, 0.8)',
  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
  '&:hover': {
    transform: 'translateY(-8px)',
    boxShadow: '0 16px 48px rgba(26, 35, 126, 0.2)',
    border: '1px solid rgba(26, 35, 126, 0.2)',
  },
}));

// Gradient Header Card
export const HeaderCard = styled(Card)(({ theme }) => ({
  background: brandColors.gradient,
  color: '#ffffff',
  borderRadius: 16,
  padding: theme.spacing(3),
  marginBottom: theme.spacing(3),
  boxShadow: '0 4px 20px rgba(26, 35, 126, 0.3)',
  '& .MuiTypography-root': {
    color: '#ffffff',
  },
}));

// Stats Card
export const StatsCard = styled(Card)(({ theme }) => ({
  background: '#ffffff',
  borderRadius: 16,
  padding: theme.spacing(2.5),
  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
  transition: 'all 0.3s ease-in-out',
  border: '1px solid rgba(26, 35, 126, 0.1)',
  '&:hover': {
    transform: 'translateY(-4px)',
    boxShadow: '0 8px 30px rgba(26, 35, 126, 0.15)',
    borderColor: brandColors.primary,
  },
}));

// Primary Gradient Button
export const GradientButton = styled(Button)(({ theme }) => ({
  background: brandColors.gradient,
  color: '#ffffff',
  fontWeight: 'bold',
  padding: '12px 32px',
  borderRadius: 8,
  textTransform: 'none',
  fontSize: '1rem',
  boxShadow: '0 4px 15px rgba(26, 35, 126, 0.3)',
  '&:hover': {
    background: brandColors.gradientHover,
    boxShadow: '0 6px 20px rgba(26, 35, 126, 0.4)',
  },
  '&:disabled': {
    background: 'rgba(26, 35, 126, 0.5)',
    color: 'rgba(255, 255, 255, 0.7)',
  },
}));

// Section Paper
export const SectionPaper = styled(Paper)(({ theme }) => ({
  padding: theme.spacing(3),
  borderRadius: 16,
  boxShadow: '0 2px 12px rgba(0, 0, 0, 0.06)',
  marginBottom: theme.spacing(3),
  background: '#ffffff',
}));

// Dashboard Grid Container
export const DashboardGrid = styled(Box)(({ theme }) => ({
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
  gap: theme.spacing(3),
  marginBottom: theme.spacing(3),
}));

// Icon Container
export const IconContainer = styled(Box)(({ theme }) => ({
  width: 56,
  height: 56,
  borderRadius: 12,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: 'linear-gradient(135deg, rgba(26, 35, 126, 0.1) 0%, rgba(13, 71, 161, 0.1) 100%)',
  color: brandColors.primary,
  fontSize: '1.8rem',
  marginBottom: theme.spacing(1.5),
}));

// Table Container
export const TableContainer = styled(Paper)(({ theme }) => ({
  borderRadius: 16,
  overflow: 'hidden',
  boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
  '& .MuiTableHead-root': {
    background: brandColors.gradient,
    '& .MuiTableCell-head': {
      color: '#ffffff',
      fontWeight: 600,
      fontSize: '0.95rem',
    },
  },
  '& .MuiTableBody-root .MuiTableRow-root': {
    '&:hover': {
      background: 'rgba(26, 35, 126, 0.04)',
    },
  },
}));

// Badge styled component
export const StatusBadge = styled(Box)(({ status }) => {
  let bgColor = brandColors.info;
  let color = '#ffffff';
  
  if (status === 'present' || status === 'completed' || status === 'active') {
    bgColor = brandColors.success;
  } else if (status === 'absent' || status === 'pending' || status === 'inactive') {
    bgColor = brandColors.error;
  } else if (status === 'late' || status === 'warning') {
    bgColor = brandColors.warning;
  }
  
  return {
    display: 'inline-block',
    padding: '4px 12px',
    borderRadius: 16,
    background: bgColor,
    color: color,
    fontSize: '0.75rem',
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  };
});

export default {
  PageContainer,
  GlassCard,
  HeaderCard,
  StatsCard,
  GradientButton,
  SectionPaper,
  DashboardGrid,
  IconContainer,
  TableContainer,
  StatusBadge,
};
