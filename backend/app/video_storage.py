"""
Video storage management for Content Understanding API.
Handles local storage of uploaded videos for history replay functionality.
"""

import os
import shutil
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from typing import Optional, Dict, List
import hashlib
import logging

logger = logging.getLogger(__name__)

class VideoStorage:
    def __init__(self, base_path: str = "stored_videos", max_file_size: int = 500 * 1024 * 1024):  # 500MB
        self.base_path = Path(base_path)
        self.max_file_size = max_file_size
        self.base_path.mkdir(exist_ok=True)
        
    def _get_month_folder(self, date: datetime = None) -> Path:
        """Get the folder path for a given month (YYYY-MM format)"""
        if date is None:
            date = datetime.now()
        month_folder = self.base_path / date.strftime("%Y-%m")
        month_folder.mkdir(exist_ok=True)
        return month_folder
    
    def _generate_video_filename(self, original_filename: str, analysis_id: str) -> str:
        """Generate a unique filename for the stored video"""
        # Sanitize original filename
        safe_name = "".join(c for c in original_filename if c.isalnum() or c in "._-")
        timestamp = int(datetime.now().timestamp())
        return f"analysis_{analysis_id}_{timestamp}_{safe_name}"
    
    def _get_file_hash(self, file_path: Path) -> str:
        """Calculate SHA-256 hash of a file for duplicate detection"""
        hash_sha256 = hashlib.sha256()
        with open(file_path, "rb") as f:
            for chunk in iter(lambda: f.read(4096), b""):
                hash_sha256.update(chunk)
        return hash_sha256.hexdigest()
    
    def save_video(self, file_data: bytes, original_filename: str, analysis_id: str) -> Optional[Dict]:
        """
        Save a video file to local storage.
        
        Args:
            file_data: The video file data as bytes
            original_filename: Original name of the uploaded file
            analysis_id: Unique identifier for this analysis
            
        Returns:
            Dict with video info if successful, None if failed
        """
        try:
            # Check file size
            if len(file_data) > self.max_file_size:
                logger.warning(f"Video file too large: {len(file_data)} bytes > {self.max_file_size}")
                return None
            
            # Generate filename and path
            month_folder = self._get_month_folder()
            filename = self._generate_video_filename(original_filename, analysis_id)
            video_path = month_folder / filename
            
            # Save the file
            with open(video_path, 'wb') as f:
                f.write(file_data)
            
            # Calculate file hash for duplicate detection
            file_hash = self._get_file_hash(video_path)
            
            # Create metadata
            video_info = {
                "analysis_id": analysis_id,
                "original_filename": original_filename,
                "stored_filename": filename,
                "file_path": str(video_path),
                "file_size": len(file_data),
                "file_hash": file_hash,
                "created_at": datetime.now().isoformat(),
                "month_folder": month_folder.name
            }
            
            # Save metadata file
            metadata_path = video_path.with_suffix('.json')
            import json
            with open(metadata_path, 'w') as f:
                json.dump(video_info, f, indent=2)
            
            logger.info(f"Video saved successfully: {filename} ({len(file_data)} bytes)")
            return video_info
            
        except Exception as e:
            logger.error(f"Failed to save video for analysis {analysis_id}: {e}")
            return None
    
    def get_video_path(self, analysis_id: str) -> Optional[Path]:
        """Get the file path for a stored video by analysis ID"""
        try:
            # Search through month folders for the video
            for month_folder in self.base_path.iterdir():
                if not month_folder.is_dir():
                    continue
                    
                # Look for files with this analysis ID
                for file_path in month_folder.glob(f"analysis_{analysis_id}_*"):
                    if file_path.suffix.lower() in ['.mp4', '.avi', '.mov', '.wmv', '.flv', '.webm', '.mkv']:
                        return file_path
            
            return None
        except Exception as e:
            logger.error(f"Failed to find video for analysis {analysis_id}: {e}")
            return None
    
    def get_video_info(self, analysis_id: str) -> Optional[Dict]:
        """Get metadata for a stored video"""
        try:
            video_path = self.get_video_path(analysis_id)
            if not video_path:
                return None
            
            metadata_path = video_path.with_suffix('.json')
            if metadata_path.exists():
                import json
                with open(metadata_path, 'r') as f:
                    return json.load(f)
            
            # Fallback: generate basic info if metadata missing
            return {
                "analysis_id": analysis_id,
                "file_path": str(video_path),
                "file_size": video_path.stat().st_size,
                "created_at": datetime.fromtimestamp(video_path.stat().st_mtime).isoformat()
            }
            
        except Exception as e:
            logger.error(f"Failed to get video info for analysis {analysis_id}: {e}")
            return None
    
    def delete_video(self, analysis_id: str) -> bool:
        """Delete a stored video and its metadata"""
        try:
            video_path = self.get_video_path(analysis_id)
            if not video_path:
                return False
            
            # Delete video file
            video_path.unlink()
            
            # Delete metadata file
            metadata_path = video_path.with_suffix('.json')
            if metadata_path.exists():
                metadata_path.unlink()
            
            logger.info(f"Deleted video for analysis {analysis_id}")
            return True
            
        except Exception as e:
            logger.error(f"Failed to delete video for analysis {analysis_id}: {e}")
            return False
    
    def cleanup_old_videos(self, days_old: int = 30) -> int:
        """Delete videos older than specified number of days"""
        deleted_count = 0
        cutoff_date = datetime.now() - timedelta(days=days_old)
        
        try:
            for month_folder in self.base_path.iterdir():
                if not month_folder.is_dir():
                    continue
                
                for file_path in month_folder.iterdir():
                    if file_path.is_file():
                        # Check file age
                        file_time = datetime.fromtimestamp(file_path.stat().st_mtime)
                        if file_time < cutoff_date:
                            file_path.unlink()
                            deleted_count += 1
                            logger.info(f"Deleted old video: {file_path.name}")
                
                # Remove empty month folders
                if not any(month_folder.iterdir()):
                    month_folder.rmdir()
            
            logger.info(f"Cleanup completed: deleted {deleted_count} old videos")
            return deleted_count
            
        except Exception as e:
            logger.error(f"Failed to cleanup old videos: {e}")
            return deleted_count
    
    def get_storage_stats(self) -> Dict:
        """Get storage usage statistics"""
        try:
            total_size = 0
            file_count = 0
            month_folders = []
            
            for month_folder in self.base_path.iterdir():
                if not month_folder.is_dir():
                    continue
                
                month_size = 0
                month_files = 0
                
                for file_path in month_folder.iterdir():
                    if file_path.is_file() and not file_path.suffix == '.json':
                        size = file_path.stat().st_size
                        total_size += size
                        month_size += size
                        file_count += 1
                        month_files += 1
                
                if month_files > 0:
                    month_folders.append({
                        "folder": month_folder.name,
                        "file_count": month_files,
                        "size_bytes": month_size,
                        "size_mb": round(month_size / (1024 * 1024), 2)
                    })
            
            return {
                "total_files": file_count,
                "total_size_bytes": total_size,
                "total_size_mb": round(total_size / (1024 * 1024), 2),
                "total_size_gb": round(total_size / (1024 * 1024 * 1024), 2),
                "month_folders": month_folders
            }
            
        except Exception as e:
            logger.error(f"Failed to get storage stats: {e}")
            return {"error": str(e)}
    
    def find_duplicates(self) -> List[Dict]:
        """Find duplicate videos based on file hash"""
        hash_to_files = {}
        duplicates = []
        
        try:
            for month_folder in self.base_path.iterdir():
                if not month_folder.is_dir():
                    continue
                
                for metadata_file in month_folder.glob("*.json"):
                    try:
                        import json
                        with open(metadata_file, 'r') as f:
                            info = json.load(f)
                        
                        file_hash = info.get('file_hash')
                        if file_hash:
                            if file_hash in hash_to_files:
                                hash_to_files[file_hash].append(info)
                            else:
                                hash_to_files[file_hash] = [info]
                    except:
                        continue
            
            # Find duplicates
            for file_hash, files in hash_to_files.items():
                if len(files) > 1:
                    duplicates.append({
                        "hash": file_hash,
                        "files": files,
                        "count": len(files)
                    })
            
            return duplicates
            
        except Exception as e:
            logger.error(f"Failed to find duplicates: {e}")
            return []

# Global instance
video_storage = VideoStorage()
