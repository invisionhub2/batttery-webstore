import * as XLSX from 'xlsx';

export const OFFICIAL_EXCEL_HEADERS = [
  'SKU',
  'Slug (URL)',
  'Product Name',
  'Brand',
  'Category',
  'Subcategory',
  'Avg Price (₦)',
  'Min Price (₦)',
  'Max Price (₦)',
  'Price Points',
  'Short Description',
  'Stock Status',
  'Image URLs',
] as const;

export interface TemplateFieldGuideRow {
  Column: string;
  Required: 'Mandatory' | 'Optional';
  Type: string;
  Description: string;
  Example: string;
}

export const TEMPLATE_FIELD_GUIDE: TemplateFieldGuideRow[] = [
  {
    Column: 'SKU',
    Required: 'Mandatory',
    Type: 'Text (Unique)',
    Description: 'Unique product identifier / manufacturer code. Duplicate SKUs in live catalogue are flagged for Skip or Update.',
    Example: 'BAT-FEL-200AH-12V',
  },
  {
    Column: 'Slug (URL)',
    Required: 'Optional',
    Type: 'URL slug',
    Description: 'URL-friendly identifier. Auto-generated from Product Name if left blank.',
    Example: 'felicity-12v-200ah-gel-battery',
  },
  {
    Column: 'Product Name',
    Required: 'Mandatory',
    Type: 'Text',
    Description: 'Full commercial product title displayed on the storefront.',
    Example: 'Felicity 12V 200Ah Deep Cycle Gel Battery',
  },
  {
    Column: 'Brand',
    Required: 'Mandatory',
    Type: 'Text',
    Description: 'Manufacturer or brand name (e.g. Legrand, Felicity, Luminous, Schneider).',
    Example: 'Felicity',
  },
  {
    Column: 'Category',
    Required: 'Mandatory',
    Type: 'Text',
    Description: 'Primary catalogue category. See the "Valid Categories" sheet for current categories.',
    Example: 'Switches',
  },
  {
    Column: 'Subcategory',
    Required: 'Optional',
    Type: 'Text',
    Description: 'Sub-classification within the primary category.',
    Example: 'Deep Cycle Gel',
  },
  {
    Column: 'Avg Price (₦)',
    Required: 'Mandatory',
    Type: 'Number (>= 0)',
    Description: 'Standard numeric unit price in Naira (no currency symbols).',
    Example: '245000',
  },
  {
    Column: 'Min Price (₦)',
    Required: 'Optional',
    Type: 'Number (>= 0)',
    Description: 'Minimum reference price. Must be <= Max Price when both are provided.',
    Example: '235000',
  },
  {
    Column: 'Max Price (₦)',
    Required: 'Optional',
    Type: 'Number (>= 0)',
    Description: 'Maximum reference price. Defaults to Avg Price when omitted.',
    Example: '260000',
  },
  {
    Column: 'Price Points',
    Required: 'Optional',
    Type: 'Integer (>= 1)',
    Description: 'Number of supplier quote points used to derive pricing. Defaults to 1.',
    Example: '1',
  },
  {
    Column: 'Short Description',
    Required: 'Optional',
    Type: 'Text',
    Description: 'Concise product summary and key technical specifications (voltage, amperage, warranty).',
    Example: '12V 200Ah sealed maintenance-free gel battery for solar and inverter backup systems.',
  },
  {
    Column: 'Stock Status',
    Required: 'Optional',
    Type: 'In Stock | Out of Stock',
    Description: 'Current availability status. Defaults to "In Stock".',
    Example: 'In Stock',
  },
  {
    Column: 'Image URLs',
    Required: 'Optional',
    Type: 'HTTP(S) URLs',
    Description: 'Optional comma-separated direct image URLs. Leave blank to enrich via SerpAPI/Cloudinary in Admin.',
    Example: '',
  },
];

const EXAMPLE_ROWS = [
  {
    SKU: 'LEG-SW-572002-EX',
    'Slug (URL)': 'legrand-arteor-2-gang-1-way-switch-white',
    'Product Name': 'Legrand Arteor 2-Gang 1-Way Switch 10AX White',
    Brand: 'Legrand',
    Category: 'Switches',
    Subcategory: 'Arteor Rocker Switches',
    'Avg Price (₦)': 8500,
    'Min Price (₦)': 8000,
    'Max Price (₦)': 9200,
    'Price Points': 2,
    'Short Description': '10AX 250V AC modular 2-gang 1-way rocker switch in gloss white finish. IEC 60669-1 compliant.',
    'Stock Status': 'In Stock',
    'Image URLs': '',
  },
  {
    SKU: 'FEL-BAT-12V200-EX',
    'Slug (URL)': 'felicity-12v-200ah-deep-cycle-gel-battery',
    'Product Name': 'Felicity 12V 200Ah Deep Cycle Gel Battery',
    Brand: 'Felicity',
    Category: 'Accessories',
    Subcategory: 'Inverter Batteries',
    'Avg Price (₦)': 245000,
    'Min Price (₦)': 235000,
    'Max Price (₦)': 260000,
    'Price Points': 1,
    'Short Description': 'Maintenance-free 12V 200Ah solar & inverter gel battery with heavy-duty cyclic recovery.',
    'Stock Status': 'In Stock',
    'Image URLs': '',
  },
];

/**
 * Generates the official BatteryStore .xlsx import template strictly aligned with
 * the existing ExcelProduct / Product schema.
 */
export function generateOfficialExcelTemplate(validCategories: string[] = []): Buffer {
  const workbook = XLSX.utils.book_new();

  // Sheet 1: Products (headers directly on row 0, auto-detected by existing parser.ts)
  const productsSheet = XLSX.utils.json_to_sheet(EXAMPLE_ROWS, {
    header: [...OFFICIAL_EXCEL_HEADERS],
  });
  productsSheet['!cols'] = [
    { wch: 20 },
    { wch: 36 },
    { wch: 44 },
    { wch: 16 },
    { wch: 20 },
    { wch: 24 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 12 },
    { wch: 52 },
    { wch: 14 },
    { wch: 36 },
  ];
  XLSX.utils.book_append_sheet(workbook, productsSheet, 'Products');

  // Sheet 2: Field Guide
  const guideSheet = XLSX.utils.json_to_sheet(TEMPLATE_FIELD_GUIDE);
  guideSheet['!cols'] = [
    { wch: 20 },
    { wch: 12 },
    { wch: 22 },
    { wch: 58 },
    { wch: 38 },
  ];
  XLSX.utils.book_append_sheet(workbook, guideSheet, 'Field Guide');

  // Sheet 3: Valid Categories
  const categoryList =
    validCategories.length > 0
      ? validCategories
      : [
          'Switches',
          'Sockets',
          'Distribution Boards',
          'MCCB & Protection',
          'Data Accessories',
          'Floor Sockets',
          'Isolators',
          'Accessories',
        ];
  const categorySheet = XLSX.utils.json_to_sheet(
    categoryList.map((name, idx) => ({
      '#': idx + 1,
      'Category Name': name,
      Usage: 'Copy exact spelling into the Category column on the Products sheet.',
    }))
  );
  categorySheet['!cols'] = [{ wch: 6 }, { wch: 28 }, { wch: 56 }];
  XLSX.utils.book_append_sheet(workbook, categorySheet, 'Valid Categories');

  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}
