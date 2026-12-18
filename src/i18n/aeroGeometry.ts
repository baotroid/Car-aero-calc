import type { Locale } from './dictionary';

const ru = {
  engineKinds: { petrol: 'Бензиновая', diesel: 'Дизельная', lpg: 'Газовая (СУГ)', ev: 'Электрическая', hybrid: 'Гибридная' },
  engineFilter: 'Силовая установка', anyEngine: 'Любая', ratedPower: 'Заводская мощность, кВт', searchExact: 'Модель, поколение и год; тип двигателя и заводская мощность уточняют поиск. Комплектацию вводить не нужно.', noMatches: 'Подтверждённой версии с такими фильтрами нет. Попробуйте снять фильтр или внесите характеристики вручную.',
  geometry: 'Форма автомобиля', geometryIntro: 'Ширина и высота берутся из раздела «Габариты». Здесь добавьте длину, колёсную базу и углы остекления. Масса и мощность не определяют C_d.',
  length: 'Длина кузова', wheelbase: 'Колёсная база', windscreen: 'Наклон лобового стекла к горизонту', rear: 'Наклон заднего стекла или ската к горизонту', optional: 'Если неизвестно — оставьте пустым.', angles: 'Углы по боковому фото', silhouette: 'Силуэт по пропорциям вашего автомобиля', silhouetteHint: 'Силуэт растягивается под длину и высоту; углы стёкол меняйте ползунками.', angleManual: 'Углы введены вручную.', anglePhoto: 'Углы получены по разметке фото.', invalid: 'Проверьте диапазоны: база должна быть меньше длины, углы — от 1° до 90°.',
  factory: 'Заводской C_d имеет приоритет. Раздел формы не заменяет исходное значение в этом режиме.',
  baseScenario: 'Типовой сценарий по кузову, не измерение этой машины',
  notEnough: 'Индивидуальный C_d пока не рассчитан: добавьте реальные размеры. Для варианта по углам нужны оба угла.',
  notValidated: 'По имеющимся эталонам модель формы не прошла проверку для этого набора признаков. Ниже — сценарии, а не индивидуальный прогноз.',
  outside: 'Форма выходит за пределы проверенных примеров для этого типа кузова. Ниже — сценарии, а не индивидуальный прогноз.',
  modified: 'Для изменённой конфигурации модель штатных кузовов не применяется. Использованы сценарии с приближёнными поправками.',
  overridden: 'Введена собственная база C_d; индивидуальная модель её не заменяет.',
  predicted: 'Оценка по геометрии, не измерение', supportedBand: 'Диапазон по ошибкам проверки; это не гарантия.', scenarioBand: 'Сценарии для сравнения, не доверительный интервал.', scenarios: 'Что меняется при другом C_d', low: 'Нижний сценарий', high: 'Верхний сценарий', consumption: 'Расход', cdA: 'C_d · A, м²',
  validation: 'Проверка по исключённым семействам', familyCount: 'семейств', baseError: 'MAE базы', geometryError: 'MAE модели', accepted: 'прошла', rejected: 'не прошла',
  lengthToHeight: 'Длина / высота', widthToHeight: 'Ширина / высота', wheelbaseToLength: 'База / длина', clearanceToHeight: 'Клиренс / высота', windscreenAngle: 'Наклон лобового стекла', rearSlopeAngle: 'Наклон заднего ската', offset: 'Калибровка базы', unused: 'Известный угол не использован: нет проверенной калибровки для углов.',
  referenceShapes: 'Похожие пропорции: опубликованные примеры, не коэффициент вашей машины',
  findDocuments: 'Искать заводскую документацию',
  outline: 'Площадь по обведённому силуэту', box: 'Площадь по рамке и типовому коэффициенту',
};
type Labels = typeof ru;
const en: Labels = {
  engineKinds: { petrol: 'Petrol', diesel: 'Diesel', lpg: 'LPG', ev: 'Electric', hybrid: 'Hybrid' },
  engineFilter: 'Powertrain', anyEngine: 'Any', ratedPower: 'Rated power, kW', searchExact: 'Enter the model, generation and year; filter by powertrain and rated power. An equipment grade is not required.', noMatches: 'No matching documented vehicle. Try removing a filter or enter the parameters manually.',
  geometry: 'Vehicle shape', geometryIntro: 'Width and height come from Dimensions. Add length, wheelbase, and glass angles here. Mass and power do not determine C_d.',
  length: 'Overall length', wheelbase: 'Wheelbase', windscreen: 'Windscreen angle from horizontal', rear: 'Rear glass or roof slope from horizontal', optional: 'Leave blank if unknown.', angles: 'Angles from a side photo', silhouette: 'Silhouette from your car’s proportions', silhouetteHint: 'The silhouette stretches to your length and height; adjust the glass angles with the sliders.', angleManual: 'Angles entered manually.', anglePhoto: 'Angles measured on the photo.', invalid: 'Check the values: wheelbase must be shorter than overall length, angles must be 1°–90°.',
  factory: 'The manufacturer’s C_d takes priority. Shape inputs do not replace it in this mode.', baseScenario: 'Body-type scenario, not a measurement for this car',
  notEnough: 'No individual C_d yet: add actual dimensions. The angle model needs both angles.', notValidated: 'The model with these features did not pass validation against the available references. The values below are scenarios, not an individual prediction.',
  outside: 'This shape is outside validated examples of the same body type. The values below are scenarios, not an individual prediction.', modified: 'The stock-body model does not cover this modified configuration. Scenarios include approximate adjustments.',
  overridden: 'A custom C_d baseline was entered; the model does not override it.', predicted: 'Geometry estimate, not a measurement', supportedBand: 'Range based on validation errors, not a guarantee.', scenarioBand: 'Comparison scenarios, not a confidence interval.', scenarios: 'How C_d affects the result', low: 'Low scenario', high: 'High scenario', consumption: 'Consumption', cdA: 'C_d · A, m²',
  validation: 'Leave-family-out validation', familyCount: 'families', baseError: 'Baseline MAE', geometryError: 'Model MAE', accepted: 'passed', rejected: 'not passed',
  lengthToHeight: 'Length / height', widthToHeight: 'Width / height', wheelbaseToLength: 'Wheelbase / length', clearanceToHeight: 'Clearance / height', windscreenAngle: 'Windscreen angle', rearSlopeAngle: 'Rear slope angle', offset: 'Baseline calibration', unused: 'Entered angles were not used: no validated calibration covers them.', referenceShapes: 'Similar proportions: published examples, not your car’s coefficient', findDocuments: 'Search for manufacturer documentation', outline: 'Area from a traced outline', box: 'Area from a bounding box and typical factor',
};
const es: Labels = {
  engineKinds: { petrol: 'Gasolina', diesel: 'Diésel', lpg: 'GLP', ev: 'Eléctrica', hybrid: 'Híbrida' },
  engineFilter: 'Propulsión', anyEngine: 'Cualquiera', ratedPower: 'Potencia nominal, kW', searchExact: 'Introduce modelo, generación y año; filtra por propulsión y potencia nominal. No hace falta indicar el acabado.', noMatches: 'No hay una versión documentada que coincida. Quita un filtro o introduce los datos a mano.',
  geometry: 'Forma del vehículo', geometryIntro: 'El ancho y la altura provienen de Dimensiones. Añade la longitud, la batalla y los ángulos. La masa y la potencia no determinan C_d.',
  length: 'Longitud total', wheelbase: 'Batalla', windscreen: 'Ángulo del parabrisas respecto a la horizontal', rear: 'Ángulo de la luneta o del techo trasero respecto a la horizontal', optional: 'Déjalo vacío si no lo conoces.', angles: 'Ángulos de una foto lateral', silhouette: 'Silueta según las proporciones de su coche', silhouetteHint: 'La silueta se estira según la longitud y la altura; ajuste los ángulos con los deslizadores.', angleManual: 'Ángulos introducidos a mano.', anglePhoto: 'Ángulos medidos en la foto.', invalid: 'Comprueba los valores: la batalla debe ser menor que la longitud; los ángulos deben estar entre 1° y 90°.',
  factory: 'El C_d del fabricante tiene prioridad. La forma no sustituye ese valor en este modo.', baseScenario: 'Escenario por tipo de carrocería, no una medición de este vehículo',
  notEnough: 'No hay un C_d individual: añade medidas reales. El modelo por ángulos necesita ambos.', notValidated: 'El modelo con estos datos no superó la validación con las referencias disponibles. Los valores son escenarios, no una predicción individual.',
  outside: 'La forma está fuera de los ejemplos validados de la misma carrocería. Los valores son escenarios, no una predicción individual.', modified: 'El modelo de serie no cubre esta configuración modificada. Los escenarios incluyen correcciones aproximadas.',
  overridden: 'Se introdujo una base C_d propia; el modelo no la sustituye.', predicted: 'Estimación geométrica, no medición', supportedBand: 'Rango basado en errores de validación, no una garantía.', scenarioBand: 'Escenarios de comparación, no un intervalo de confianza.', scenarios: 'Cómo influye C_d en el resultado', low: 'Escenario inferior', high: 'Escenario superior', consumption: 'Consumo', cdA: 'C_d · A, m²',
  validation: 'Validación excluyendo familias', familyCount: 'familias', baseError: 'MAE de la base', geometryError: 'MAE del modelo', accepted: 'superada', rejected: 'no superada',
  lengthToHeight: 'Longitud / altura', widthToHeight: 'Anchura / altura', wheelbaseToLength: 'Batalla / longitud', clearanceToHeight: 'Altura libre / altura', windscreenAngle: 'Ángulo del parabrisas', rearSlopeAngle: 'Ángulo trasero', offset: 'Calibración de la base', unused: 'No se usaron los ángulos: no hay calibración validada para ellos.', referenceShapes: 'Proporciones similares: ejemplos publicados, no el coeficiente de tu coche', findDocuments: 'Buscar documentación del fabricante', outline: 'Área del contorno trazado', box: 'Área del rectángulo y factor típico',
};
export const aeroText: Record<Locale, Labels> = { ru, en, es };
