export type LoadUnit = "kg" | "lb" | "placas" | "discos";

export interface NutritionTarget {
  calorias: number;
  proteina_g: number;
  carbohidratos_g: number;
  grasa_g: number;
}

export interface WorkoutExercise {
  grupo_muscular: string;
  ejercicio: string;
  series: number;
  repeticiones: string;
  descanso_seg: number;
  rir_objetivo: string;
  alternativa_equipo_ocupado: string;
  nota_lesion?: string;
  referencia_inicial?: string;
}

export interface WorkoutDay {
  dia: string;
  enfoque: string;
  calentamiento: string[];
  ejercicios: WorkoutExercise[];
}

export interface WorkoutPlanJson {
  division: string;
  dias: WorkoutDay[];
}

export interface WorkoutLogRow {
  id: string;
  fecha: string;
  ejercicio: string;
  serie: number;
  peso_kg: number;
  unidad_carga: LoadUnit;
  repeticiones: number;
  rir: number | null;
}

export interface WorkoutSessionRow {
  id: string;
  fecha: string;
  dia: string;
  duracion_seg: number;
  series_totales: number;
  ejercicios_completados: number;
}