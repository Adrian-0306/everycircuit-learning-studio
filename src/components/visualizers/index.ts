import { createElement } from 'react';
import type { VisualizerId } from '../../curriculum/types';
import { MagneticCircuitVisualizer } from './MagneticCircuitVisualizer';
import { PhasorSineVisualizer } from './PhasorSineVisualizer';
import { ResistorColorCodeTool } from './ResistorColorCodeTool';
import { ThreePhaseVisualizer } from './ThreePhaseVisualizer';
import { TransformerMachineVisualizer } from './TransformerMachineVisualizer';

export {
  ResistorColorCodeTool,
  MagneticCircuitVisualizer,
  PhasorSineVisualizer,
  ThreePhaseVisualizer,
  TransformerMachineVisualizer,
};

export function VisualizerRenderer({ id }: { id: VisualizerId }) {
  switch (id) {
    case 'resistor_color':
      return createElement(ResistorColorCodeTool);
    case 'magnetic_circuit':
      return createElement(MagneticCircuitVisualizer);
    case 'phasor_sine':
      return createElement(PhasorSineVisualizer);
    case 'three_phase':
      return createElement(ThreePhaseVisualizer);
    case 'transformer_machine':
      return createElement(TransformerMachineVisualizer);
    default:
      return null;
  }
}
