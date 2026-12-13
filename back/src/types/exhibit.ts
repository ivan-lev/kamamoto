import type { Types } from 'mongoose';

export interface Exhibit {
	id: number;
	name: string;
	thumbnail: string;
	age?: string;
	category: Types.ObjectId;
	style: Types.ObjectId;
	images: string[];
	description: string;

	potter: Types.ObjectId;

	additionalImages: string[];
	additionalDescription?: string;

	price: number;
	height?: number;
	length?: number;
	width?: number;
	diameter?: number;
	footDiameter?: number;
	weight?: number;
	volume?: number;
	weightOfSet?: number;

	complectation: string[];
	preservation?: string;
	season: 'весна' | 'лето' | 'осень' | 'зима';

	isActive: boolean;
};

export type ExhibitPayload = Omit<Exhibit, 'category' | 'style' | 'potter'> & {
	category: string;
	style: string;
	potter: string;
};

export type ExhibitAdmin = Omit<Exhibit, 'category' | 'style' | 'potter'> & {
	category: { name: string; title: string } | null;
	style: { name: string; title: string } | null;
	potter: { id: string; name: string } | null;
};
