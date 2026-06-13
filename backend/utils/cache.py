"""
Aethermoor - Cache Management

Clears Python bytecode cache (.pyc, __pycache__) to prevent stale
bytecode from causing issues after code updates.
"""

import os
import sys
import shutil


def clear_pycache(directory: str, verbose: bool = True) -> int:
    """
    Recursively clear all __pycache__ directories and .pyc files.
    
    Args:
        directory: Root directory to clean
        verbose: Print progress messages
        
    Returns:
        Number of items removed
    """
    count = 0
    base_dir = os.path.abspath(directory)
    
    if not os.path.exists(base_dir):
        return 0
    
    for root, dirs, files in os.walk(base_dir):
        if '__pycache__' in dirs:
            pycache_path = os.path.join(root, '__pycache__')
            try:
                shutil.rmtree(pycache_path)
                count += 1
                if verbose:
                    print(f"[cache] Removed __pycache__: {pycache_path}")
            except Exception as e:
                if verbose:
                    print(f"[cache] Failed to remove {pycache_path}: {e}")
            dirs.remove('__pycache__')
        
        for file in files:
            if file.endswith('.pyc'):
                pyc_path = os.path.join(root, file)
                try:
                    os.remove(pyc_path)
                    count += 1
                    if verbose:
                        print(f"[cache] Removed {pyc_path}")
                except Exception as e:
                    if verbose:
                        print(f"[cache] Failed to remove {pyc_path}: {e}")
    
    return count


def clear_pyc_in_file(file_path: str) -> bool:
    """
    Remove the .pyc file associated with a .py file.
    
    Args:
        file_path: Path to .py file
        
    Returns:
        True if removed, False otherwise
    """
    pyc_path = file_path + 'c'
    if os.path.exists(pyc_path):
        try:
            os.remove(pyc_path)
            return True
        except Exception:
            return False
    return False


def rename_stderr_log(base_dir: str, verbose: bool = True) -> str:
    """
    Rename stderr.log with timestamp if it exists and has content.
    
    Args:
        base_dir: Directory containing stderr.log
        verbose: Print progress messages
        
    Returns:
        Path to renamed file, or empty string if no file existed
    """
    stderr_path = os.path.join(base_dir, 'stderr.log')
    old_stderr_path = os.path.join(base_dir, 'stderr.log.old')
    
    if os.path.exists(stderr_path):
        file_size = os.path.getsize(stderr_path)
        if file_size > 0:
            from datetime import datetime
            timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
            renamed_path = os.path.join(base_dir, f'stderr_{timestamp}.log')
            try:
                shutil.move(stderr_path, renamed_path)
                if verbose:
                    print(f"[cache] Renamed stderr.log -> {os.path.basename(renamed_path)}")
                return renamed_path
            except Exception as e:
                if verbose:
                    print(f"[cache] Failed to rename stderr.log: {e}")
        else:
            try:
                os.remove(stderr_path)
                if verbose:
                    print(f"[cache] Removed empty stderr.log")
            except Exception as e:
                if verbose:
                    print(f"[cache] Failed to remove empty stderr.log: {e}")
    
    if os.path.exists(old_stderr_path):
        try:
            os.remove(old_stderr_path)
            if verbose:
                print(f"[cache] Removed old stderr.log.old")
        except Exception:
            pass
    
    return ''


def startup_cleanup(base_dir: str = None, verbose: bool = True) -> dict:
    """
    Run all startup cleanup tasks.
    
    Args:
        base_dir: Application base directory (defaults to this file's directory)
        verbose: Print progress messages
        
    Returns:
        Dictionary with cleanup results
    """
    results = {
        'pycache_dirs_removed': 0,
        'pyc_files_removed': 0,
        'stderr_renamed': False,
        'errors': []
    }
    
    try:
        if base_dir is None:
            base_dir = os.path.dirname(os.path.abspath(__file__))
        
        if not os.path.exists(base_dir):
            results['errors'].append('base_dir does not exist')
            return results
        
        if verbose:
            try:
                print(f"[cache] Running startup cleanup for: {base_dir}")
            except Exception:
                pass
        
        try:
            count = clear_pycache(base_dir, verbose=verbose)
            results['pycache_dirs_removed'] = count
        except Exception as e:
            results['errors'].append(f"pycache clear failed: {e}")
        
        try:
            renamed = rename_stderr_log(base_dir, verbose=verbose)
            results['stderr_renamed'] = bool(renamed)
            results['stderr_path'] = renamed
        except Exception as e:
            results['errors'].append(f"stderr rename failed: {e}")
        
        if verbose:
            try:
                print(f"[cache] Startup cleanup complete")
            except Exception:
                pass
    except Exception as e:
        results['errors'].append(f"startup_cleanup failed: {e}")
    
    return results


if __name__ == '__main__':
    base = os.path.dirname(os.path.abspath(__file__))
    startup_cleanup(base, verbose=True)