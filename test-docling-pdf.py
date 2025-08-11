#!/usr/bin/env python3
"""
Test Docling PDF processing
"""

from docling.document_converter import DocumentConverter
import sys
import json

def test_pdf(pdf_path):
    print(f"Processing: {pdf_path}")
    
    try:
        # Create converter
        converter = DocumentConverter()
        
        # Process PDF
        result = converter.convert(pdf_path)
        
        # Get markdown
        markdown = result.markdown
        print(f"\n=== Markdown Output (first 500 chars) ===")
        print(markdown[:500] if markdown else "No markdown generated")
        
        # Check for pages
        doc = result.document
        if hasattr(doc, 'pages'):
            print(f"\n=== Pages: {len(doc.pages)} ===")
            for i, page in enumerate(doc.pages[:2]):  # Show first 2 pages
                page_text = page.text if hasattr(page, 'text') else str(page)
                print(f"\nPage {i+1} (first 200 chars):")
                print(page_text[:200] if page_text else "No text")
        
        # Check for tables
        if hasattr(doc, 'tables'):
            print(f"\n=== Tables found: {len(doc.tables)} ===")
        
        print("\n✅ PDF processed successfully!")
        return True
        
    except Exception as e:
        print(f"\n❌ Error processing PDF: {e}")
        import traceback
        traceback.print_exc()
        return False

if __name__ == "__main__":
    pdf_path = sys.argv[1] if len(sys.argv) > 1 else "./node_modules/pdf-parse/test/data/01-valid.pdf"
    test_pdf(pdf_path)