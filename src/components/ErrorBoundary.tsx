import { Component, ErrorInfo, ReactNode } from 'react';
import { Button } from './Button';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in UI boundary:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-[240px] p-6 m-4 bg-red-50/50 border border-red-200 rounded-lg flex flex-col items-center justify-center text-center">
          <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center text-red-600 mb-3">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900 mb-1">Đã xảy ra lỗi trên màn hình</h3>
          <p className="text-xs text-slate-600 max-w-md mb-4 font-mono bg-white p-2 rounded border border-red-100">
            {this.state.error?.message || 'Lỗi không xác định trong component React.'}
          </p>
          <Button variant="secondary" size="sm" onClick={this.handleReset}>
            <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
            Tải lại vùng giao diện
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}
