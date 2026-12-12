import { Link } from '@tanstack/react-router';
import { Download, MoreHorizontal, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { errorMessage } from '@/lib/api-error';
import { downloadTransactionsCsv } from '../export';
import type { TransactionFilters } from '../queries';

/** Import a statement, or export what the current filters show. */
export const TransactionsMenu = ({ filters }: { filters: TransactionFilters }) => {
  const exportCsv = async () => {
    const id = toast.loading('Preparing the CSV…');
    try {
      await downloadTransactionsCsv(filters);
      toast.success('CSV downloaded', { id });
    } catch (error) {
      toast.error(errorMessage(error), { id });
    }
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" aria-label="Import or export">
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuItem asChild>
          <Link to="/import">
            <Upload />
            Import CSV
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void exportCsv()}>
          <Download />
          Export these as CSV
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
