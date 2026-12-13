import type { Types } from 'mongoose';
import type { ArticleSection } from './article';

export interface Potter {
	_id: Types.ObjectId;
	id: string;
	name: string;
	japaneseName?: string;
	lifeDates?: string;
	photo?: string;
	info?: string;
	isLNT: boolean;
	article: ArticleSection[];
	showArticle: boolean;
};

// Публичная информация о мастере в карточке лота: статья запрашивается отдельно.
export type ExhibitPotter = Pick<Potter, 'id' | 'name' | 'japaneseName' | 'lifeDates' | 'photo' | 'info' | 'isLNT' | 'showArticle'>;

export type PotterArticle = Pick<Potter, 'id' | 'name' | 'article'>;
