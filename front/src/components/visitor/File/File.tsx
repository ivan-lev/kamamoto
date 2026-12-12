import type { DownloadFile } from '@/types/file';
import './File.scss';

interface Props {
	file: DownloadFile;
}

export default function File({ file }: Props) {
	return (
		<div className="file">
			<a className="file__link" href={ file.name } download>
				<img className="file__preview" src={ file.thumbnail || '/__spritemap#sprite-download-docx-view' } alt="Превью файла" />
			</a>
			<p className="file__description">{ file.description }</p>
		</div>
	);
}
