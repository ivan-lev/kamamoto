import type { JapaneseOrganisation } from '@/types/japaneseOrganisation';
import parse from 'html-react-parser';
import { htmlParserOptions } from '@/variables/htmlParserOptions';
import './TermsList.scss';

// Список записей разделов «Полезного» (выставки, сообщества): title, id и картинка — как есть,
// description — как HTML
interface Props {
	items: JapaneseOrganisation[];
}

export default function TermsList({ items }: Props) {
	return (
		<div className="terms-list">
			{ items.map((item) => {
				return (
					<div className="terms-list__item" key={ item.id }>
						<span className="terms-list__title" id={ item.id }>{ item.title }</span>
						<span className="terms-list__japanese-title">{ item.kanji }</span>
						{ item.image && <img src={ item.image } className="terms-list__image" /> }

						<div className="terms-list__description">
							{ parse(item.description, htmlParserOptions) }
						</div>
					</div>
				);
			}) }
		</div>
	);
}
