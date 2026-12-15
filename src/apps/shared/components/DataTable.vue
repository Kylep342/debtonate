<script setup lang="ts">
import OverflowTooltip from '@/apps/shared/components/ui/OverflowTooltip.vue';
import { TableHeader } from '@/apps/shared/types/app';
import elementIds from '@/apps/shared/constants/elementIds';
import { exportToCsv, exportToJson, computeStateHash } from '@/apps/shared/functions/export';

const props = withDefaults(
  defineProps<{
    title: string;
    subtitle: string;
    headers: TableHeader[];
    rows: Record<string, string>[];
    totals: Record<string, string>;
    exportable?: boolean;
    stateHash?: string;
    note?: string;
  }>(),
  {
    exportable: true,
    stateHash: '',
    note: '',
  }
);

const splitCellValue = (val?: string | number): { primary: string; secondary: string | null } => {
  if (val === undefined || val === null) return { primary: '', secondary: null };
  const str = String(val);
  const match = str.match(/^(.*?)(\s*\([^)]+\))$/);
  if (!match) return { primary: str, secondary: null };
  return { primary: match[1], secondary: match[2].trim() };
};

const slugify = (text: string): string =>
  (text || 'schedule')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');

const getExportFilename = (): string => {
  const base = slugify(props.title);
  const hash = props.stateHash || computeStateHash({
    title: props.title,
    headers: props.headers,
    rows: props.rows,
    totals: props.totals,
  });
  return `${base}_${hash}`;
};

const handleExportCsv = (): void => {
  const filename = getExportFilename();
  exportToCsv(filename, props.headers, props.rows, props.totals);
};

const handleExportJson = (): void => {
  const filename = getExportFilename();
  exportToJson(filename, {
    title: props.title,
    subtitle: props.subtitle,
    headers: props.headers,
    rows: props.rows,
    totals: props.totals,
    exportedAt: new Date().toISOString(),
  });
};
</script>

<template>
  <div class="details-card card bg-base-100 border border-base-content/10 shadow-sm rounded-2xl p-3 sm:p-4 flex flex-col gap-3 flex-1 min-h-0">
    <!-- Header with Title, Subtitle, and Controls -->
    <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 border-b border-base-content/10 pb-2.5 shrink-0">
      <div class="min-w-0">
        <OverflowTooltip
          tag="h3"
          :text="title"
          class="text-sm sm:text-base font-bold text-base-content tracking-tight truncate"
        >
          {{ title }}
        </OverflowTooltip>
        <OverflowTooltip
          v-if="subtitle"
          tag="p"
          :text="subtitle"
          class="text-xs text-base-content/60 mt-0.5 truncate"
        >
          {{ subtitle }}
        </OverflowTooltip>
        <OverflowTooltip
          v-if="note"
          tag="div"
          :text="note"
          class="text-[11px] text-base-content/60 mt-0.5 font-mono truncate"
        >
          {{ note }}
        </OverflowTooltip>
      </div>
      <div
        v-if="exportable && rows.length > 0"
        class="flex items-center gap-1 shrink-0 sm:pt-0.5"
      >
        <base-button
          :id="elementIds.BTN_EXPORT_SCHEDULE_CSV"
          class="btn-xs btn-outline"
          title="Download amortization schedule as CSV"
          @click="handleExportCsv"
        >
          CSV
        </base-button>
        <base-button
          :id="elementIds.BTN_EXPORT_SCHEDULE_JSON"
          class="btn-xs btn-outline"
          title="Download amortization schedule as JSON"
          @click="handleExportJson"
        >
          JSON
        </base-button>
      </div>
    </div>
    <div :class="['details-table-scroll', 'justifyCenter', 'flex-1', 'min-h-0', 'overflow-y-auto', 'overflow-x-auto', 'overscroll-contain', 'rounded-xl', 'border', 'border-base-content/10']">
      <base-table :class="['table-sm']">
        <template #header>
          <thead class="z-20">
            <tr>
              <th
                v-for="(header, colIdx) in headers"
                :key="header.key"
                :class="[
                  header.class || (colIdx === 0 ? 'text-left' : 'text-right'),
                  'whitespace-nowrap',
                  'bg-base-100',
                  colIdx === 0 ? 'sticky left-0 top-0 z-30 sticky-col' : '',
                ]"
              >
                {{ header.label }}
              </th>
            </tr>
          </thead>
        </template>
        <template #body>
          <tbody>
            <tr
              v-for="(row, index) in rows"
              :key="index"
            >
              <td
                v-for="(header, colIdx) in headers"
                :key="header.key"
                :class="[
                  header.class || (colIdx === 0 ? 'text-left' : 'text-right'),
                  'whitespace-nowrap',
                  colIdx === 0 ? 'sticky left-0 z-10 bg-base-100 sticky-col font-mono' : '',
                ]"
              >
                <span>{{ splitCellValue(row[header.key]).primary }}</span>
                <span
                  v-if="splitCellValue(row[header.key]).secondary"
                  class="text-base-content/60 text-xs ml-1 font-mono"
                >{{ splitCellValue(row[header.key]).secondary }}</span>
              </td>
            </tr>
          </tbody>
        </template>
        <template #footer>
          <tfoot class="z-20">
            <tr>
              <td
                v-for="(header, colIdx) in headers"
                :key="header.key"
                :class="[
                  header.class || (colIdx === 0 ? 'text-left' : 'text-right'),
                  'whitespace-nowrap',
                  'bg-base-100',
                  colIdx === 0 ? 'sticky left-0 bottom-0 z-30 sticky-col' : '',
                ]"
              >
                <b>{{ splitCellValue(totals[header.key]).primary }}</b>
                <span
                  v-if="splitCellValue(totals[header.key]).secondary"
                  class="text-base-content/60 text-xs ml-1 font-mono font-normal"
                >{{ splitCellValue(totals[header.key]).secondary }}</span>
              </td>
            </tr>
          </tfoot>
        </template>
      </base-table>
    </div>
  </div>
</template>

<style scoped>
.sticky-col {
  box-shadow: inset -1px 0 0 color-mix(in srgb, currentColor 12%, transparent);
}
</style>
