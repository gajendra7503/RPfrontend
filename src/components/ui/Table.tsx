import type {
  TableHTMLAttributes,
  HTMLAttributes,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from "react";


export const Table = ({
  className = "",
  children,
  ...props
}: TableHTMLAttributes<HTMLTableElement>) => (
  <table
    className={`w-full text-sm ${className}`}
    {...props}
  >
    {children}
  </table>
);


export const TableHeader = ({
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLTableSectionElement>) => (
  <thead
    className={`bg-gray-50 border-b border-gray-100 ${className}`}
    {...props}
  >
    {children}
  </thead>
);


export const TableBody = ({
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLTableSectionElement>) => (
  <tbody
    className={`divide-y divide-gray-50 ${className}`}
    {...props}
  >
    {children}
  </tbody>
);


export const TableRow = ({
  className = "",
  children,
  ...props
}: HTMLAttributes<HTMLTableRowElement>) => (
  <tr
    className={`hover:bg-gray-50 transition-colors duration-100 ${className}`}
    {...props}
  >
    {children}
  </tr>
);


export const TableHead = ({
  className = "",
  children,
  ...props
}: ThHTMLAttributes<HTMLTableCellElement>) => (
  <th
    className={`
      px-5 py-3.5
      text-left
      text-xs
      font-semibold
      text-gray-500
      uppercase
      tracking-wider
      ${className}
    `}
    {...props}
  >
    {children}
  </th>
);


export const TableCell = ({
  className = "",
  children,
  ...props
}: TdHTMLAttributes<HTMLTableCellElement>) => (
  <td
    className={`px-5 py-4 text-gray-700 ${className}`}
    {...props}
  >
    {children}
  </td>
);
