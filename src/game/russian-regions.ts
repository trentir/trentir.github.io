import worldData from '../data/countries.json';
import geography from '../data/russian-geography.json';
import type { Country } from './types';

const russia = worldData.find(country => country.id === 'RUS') as Country;
type District = keyof typeof geography.districts;

export const russianRegions = geography.regions.map(region => {
  const district = geography.districts[region.district as District];
  return {
    ...russia,
    id: region.id,
    name_ru: region.nameRu,
    name_en: region.nameEn,
    name_zh: region.nameEn,
    name_ko: region.nameEn,
    pop: region.population / 1000,
    births: region.births,
    le: district.lifeExpectancy,
    gap: district.femaleLifeExpectancy - district.maleLifeExpectancy,
    lifeExpectancyBySex: { M: district.maleLifeExpectancy, F: district.femaleLifeExpectancy },
    im: district.infantMortality,
    tfr: district.fertility,
    urb: region.urbanPercent ?? district.urbanPercent,
    // Scale the Russian economic baseline by the district wage index.
    ppp: Math.round(russia.ppp * district.monthlyWage / geography.nationalMonthlyWage),
  };
});
