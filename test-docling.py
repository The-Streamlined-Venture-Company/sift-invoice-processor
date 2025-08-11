#!/usr/bin/env python3
"""
Test Docling installation and basic functionality
"""

print("Testing Docling installation...")

try:
    from docling.document_converter import DocumentConverter
    print("✅ Docling imported successfully")
    
    # Try to create a converter
    converter = DocumentConverter()
    print("✅ DocumentConverter created successfully")
    
    print("\nDocling is installed and working!")
    
except ImportError as e:
    print(f"❌ Failed to import Docling: {e}")
except Exception as e:
    print(f"❌ Error: {e}")

print("\nTesting FastAPI server...")
try:
    import fastapi
    import uvicorn
    print("✅ FastAPI and Uvicorn installed")
except ImportError as e:
    print(f"❌ Missing dependency: {e}")