# Context: src/components/ui

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-05T20:39:58.382Z

## File Summaries
- **close-button.tsx** (UI component/module): CloseButton.
  - Dependencies: @chakra-ui, lucide-react, react.
  - No hook usage detected.
- **ConfirmDialog.tsx** (UI component/module): ConfirmDialog.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **dialog.tsx** (UI component/module): DialogContent, DialogCloseTrigger, DialogRoot, DialogFooter, DialogHeader.
  - Dependencies: @chakra-ui, react.
  - No hook usage detected.
- **FilterPills.tsx** (UI component/module): FilterPills.
  - Dependencies: @chakra-ui, react.
  - No hook usage detected.
- **MobileBottomSheet.tsx** (UI component/module): MobileBottomSheet.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useEffect.
- **Toaster.tsx** (UI component/module): AppToaster, ToastStatusIcon.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **VirtualizedGrid.tsx** (UI component/module): VirtualizedGrid.
  - Dependencies: @chakra-ui, react.
  - Hooks: useWindowVirtualGrid.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react.
- ConfirmDialog.tsx imports local modules: ./dialog.
- dialog.tsx imports local modules: ./close-button.
- Toaster.tsx imports local modules: ../../utils/toast.
- VirtualizedGrid.tsx imports local modules: ../../hooks/useWindowVirtualGrid.

## Risks / Follow-ups
- Files with side effects or environment coupling: MobileBottomSheet.tsx.
